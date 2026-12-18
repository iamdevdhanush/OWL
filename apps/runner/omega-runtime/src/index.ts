import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { dirname, join } from "node:path";
import {
  AgentWorkflowRunner,
  FileWorkflowRunStore,
  defineWorkflow,
  inputStep,
  outputStep,
  tool,
  toolStep,
  waitStep,
} from "@future-agi/omega-core";
import {
  validateCapabilityExecutorPath,
  validateCliPayloadPath,
  validateRepoPath,
  validateStorePath,
} from "./security.js";

export interface WorkflowStepDef {
  step_key: string;
  title: string;
  capability: string;
  status: string;
  idempotency_key: string;
  requires_approval?: boolean;
}

export interface OmegaTaskPayload {
  task_id: string;
  run_id?: string;
  prompt: string;
  repo_path: string;
  permission_level: string;
  steps: WorkflowStepDef[];
  completed_steps: string[];
  store_path?: string;
  capability_executor?: string;
  resume?: boolean;
  resume_values?: Record<string, unknown>;
}

function emit(event: Record<string, unknown>): void {
  process.stdout.write(JSON.stringify(event) + "\n");
}

function ensureStoreKey(): void {
  if (!process.env.OMEGA_STORE_KEY) {
    process.env.OMEGA_STORE_KEY = randomBytes(32).toString("base64");
  }
}

const ALLOWED_PYTHON_BINS = new Set(["python", "python3", "python.exe"]);

async function invokeCapabilityExecutor(
  executorScript: string,
  argsPayload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const safeExecutor = validateCapabilityExecutorPath(executorScript);
  const rawBin = (process.env.OWL_PYTHON_BIN || "python").trim();
  const pyBin = ALLOWED_PYTHON_BINS.has(rawBin) ? rawBin : "python";
  return new Promise((resolve, reject) => {
    const child = spawn(pyBin, [safeExecutor], {
      stdio: ["pipe", "pipe", "pipe"],
      shell: false,
      env: process.env,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", (err) => reject(err));
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Capability executor exited ${code}: ${stderr.trim() || stdout.trim()}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout.trim() || "{}"));
      } catch {
        resolve({ raw: stdout.trim() });
      }
    });
    child.stdin.write(JSON.stringify(argsPayload));
    child.stdin.end();
  });
}

export async function runOwlOmegaWorkflow(payload: OmegaTaskPayload): Promise<{
  status: string;
  output: unknown;
  checkpointsCount: number;
}> {
  ensureStoreKey();
  const runId = payload.run_id || `owl-${payload.task_id}`;
  const rawStorePath = payload.store_path || join(process.cwd(), ".omega_runs", `${runId}.json`);
  const storePath = validateStorePath(rawStorePath);
  const safeRepoPath = validateRepoPath(payload.repo_path);
  const safeExecutorPath = payload.capability_executor
    ? validateCapabilityExecutorPath(payload.capability_executor)
    : undefined;
  mkdirSync(dirname(storePath), { recursive: true });

  const store = new FileWorkflowRunStore(storePath);
  const capturedCheckpoints: any[] = [];
  let existingRecord: any;
  try {
    existingRecord = await store.get(runId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Corrupted or unreadable checkpoint store at ${storePath}: ${msg}`);
  }
  const priorCheckpoints: any[] = existingRecord?.run?.checkpoints || [];
  let saveQueue: Promise<void> = Promise.resolve();
  let wfRef: any = null;
  let runInputRef: any = null;

  const persistSnapshot = (status: string, extraRunFields: Record<string, unknown> = {}): Promise<void> => {
    saveQueue = saveQueue.then(async () => {
      if (!wfRef || !runInputRef) return;
      await store.save({
        workflow: wfRef,
        input: runInputRef,
        run: {
          id: runId,
          workflowId: wfRef.id,
          traceId: `trace_${runId}`,
          status: status as any,
          startedAt: new Date().toISOString(),
          steps: [],
          supersteps: capturedCheckpoints.length,
          ...extraRunFields,
          checkpoints: [...priorCheckpoints, ...capturedCheckpoints],
        } as any,
      });
    });
    return saveQueue;
  };

  const runner = new AgentWorkflowRunner({
    durability: "sync",
    onCheckpoint: async (cp) => {
      capturedCheckpoints.push(cp);
      await persistSnapshot("running");
      emit({
        type: "omega_checkpoint",
        workflow_id: `owl-${payload.task_id}`,
        superstep: (cp as any)?.superstep ?? capturedCheckpoints.length,
        completed_steps: priorCheckpoints.length + capturedCheckpoints.length,
      });
    },
    onEvent: async (ev) => {
      emit({
        type: "omega_event",
        event: ev,
      });
    },
  });

  const executeCapabilityTool = tool({
    name: "owl_capability_exec",
    description: "Execute an OWL capability step inside the sandboxed runner.",
    inputSchema: {
      taskId: "string",
      stepKey: "string",
      capability: "string",
      title: "string",
      repoPath: "string",
      permissionLevel: "string",
      prompt: "string",
      priorContext: "object",
    },
    execute: async (args: Record<string, unknown>) => {
      emit({
        type: "step_started",
        step_key: args.stepKey,
        capability: args.capability,
        title: args.title,
      });

      let result: Record<string, unknown>;
      if (safeExecutorPath && existsSync(safeExecutorPath)) {
        result = await invokeCapabilityExecutor(safeExecutorPath, args);
      } else {
        result = {
          stepKey: args.stepKey,
          capability: args.capability,
          ok: true,
          message: `Executed ${String(args.capability)}`,
        };
      }

      emit({
        type: result.ok === false ? "step_failed" : "step_completed",
        step_key: args.stepKey,
        capability: args.capability,
        result,
      });

      if (result.ok === false) {
        const err = new Error(String(result.message || "Capability step failed"));
        (err as any).stepResult = result;
        throw err;
      }
      return result as any;
    },
  });

  const workflowSteps: any[] = [inputStep()];
  let lastNodeId = "input";

  for (const step of payload.steps) {
    if (step.requires_approval) {
      const waitId = `approval_${step.step_key}`;
      workflowSteps.push(waitStep(waitId, { resumeKey: `approve_${step.step_key}` }));
      lastNodeId = waitId;
    }

    workflowSteps.push(
      toolStep(step.step_key, executeCapabilityTool, {
        arguments: {
          taskId: payload.task_id,
          stepKey: step.step_key,
          capability: step.capability,
          title: step.title,
          repoPath: safeRepoPath,
          permissionLevel: payload.permission_level,
          prompt: payload.prompt,
          priorContext: lastNodeId === "input" ? "{{input}}" : `{{nodes.${lastNodeId}}}`,
        },
        onError: (err) => {
          emit({
            type: "omega_step_error_handled",
            step_key: step.step_key,
            error_name: err.name,
          });
          return {
            update: {
              ok: false,
              stepKey: step.step_key,
              capability: step.capability,
              error: err.name,
            },
          };
        },
      })
    );
    lastNodeId = step.step_key;
  }

  workflowSteps.push(
    outputStep("final_output", {
      input: lastNodeId === "input" ? "{{input}}" : `{{nodes.${lastNodeId}}}`,
    })
  );

  const wf = defineWorkflow({
    id: `owl-${payload.task_id}`,
    name: `OWL Task ${payload.task_id}`,
    outputNodeId: "final_output",
    steps: workflowSteps,
  });

  for (const t of wf.tools) {
    runner.runtime.tools.register(t);
  }

  emit({
    type: "omega_initialized",
    omega_core: true,
    workflow_id: wf.workflow.id,
    node_count: wf.workflow.nodes.length,
  });

  const runInput = {
    runId,
    input: {
      taskId: payload.task_id,
      prompt: payload.prompt,
      repoPath: safeRepoPath,
      permissionLevel: payload.permission_level,
    },
  };
  wfRef = wf.workflow;
  runInputRef = runInput;

  let runResult: any;
  const lastCp = priorCheckpoints.at(-1);

  if (payload.resume && lastCp) {
    emit({
      type: "omega_resuming",
      run_id: runId,
      restored_checkpoints: priorCheckpoints.length,
    });
    const resumeInput = {
      ...runInput,
      metadata: {
        workflowResumes: (payload.resume_values ?? {}) as any,
      },
    };
    runResult = await runner.resume(wf.workflow, resumeInput, {
      checkpoint: lastCp,
    });
  } else {
    runResult = await runner.run(wf.workflow, runInput);
  }

  await persistSnapshot(runResult.status, runResult);

  emit({
    type: "omega_finished",
    status: runResult.status,
    output: runResult.output,
    checkpoints_saved: capturedCheckpoints.length,
  });

  return {
    status: runResult.status,
    output: runResult.output,
    checkpointsCount: capturedCheckpoints.length,
  };
}

async function main(): Promise<void> {
  const rawInputPath = process.argv[2];
  if (!rawInputPath) {
    console.error("Usage: node dist/index.js <task-payload.json>");
    process.exit(2);
  }
  const safeInputPath = validateCliPayloadPath(rawInputPath);
  const raw = readFileSync(safeInputPath, "utf-8");
  const payload = JSON.parse(raw) as OmegaTaskPayload;

  await runOwlOmegaWorkflow(payload);
}

const isCliEntry = process.argv[1]?.endsWith("index.js");
if (isCliEntry) {
  main().catch((err) => {
    const msg = err instanceof Error ? err.message : String(err);
    emit({
      type: "omega_error",
      error: msg,
    });
    process.exit(1);
  });
}
