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

async function invokeCapabilityExecutor(
  executorScript: string,
  argsPayload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const pyBin = process.env.OWL_PYTHON_BIN || "python";
    const child = spawn(pyBin, [executorScript], {
      stdio: ["pipe", "pipe", "pipe"],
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
  const storePath = payload.store_path || join(process.cwd(), ".omega_runs", `${runId}.json`);
  mkdirSync(dirname(storePath), { recursive: true });

  const store = new FileWorkflowRunStore(storePath);
  const capturedCheckpoints: any[] = [];

  const runner = new AgentWorkflowRunner({
    durability: "sync",
    onCheckpoint: async (cp) => {
      capturedCheckpoints.push(cp);
      emit({
        type: "omega_checkpoint",
        workflow_id: `owl-${payload.task_id}`,
        superstep: (cp as any)?.superstep ?? capturedCheckpoints.length,
        completed_steps: capturedCheckpoints.length,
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
      if (payload.capability_executor && existsSync(payload.capability_executor)) {
        result = await invokeCapabilityExecutor(payload.capability_executor, args);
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
          repoPath: payload.repo_path,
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
      repoPath: payload.repo_path,
      permissionLevel: payload.permission_level,
    },
  };

  let runResult: any;
  const existingRecord = await store.get(runId);

  const lastCp = existingRecord?.run?.checkpoints?.at(-1);

  if (payload.resume && lastCp) {
    emit({
      type: "omega_resuming",
      run_id: runId,
      restored_checkpoints: existingRecord!.run!.checkpoints!.length,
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

  await store.save({
    workflow: wf.workflow,
    input: runInput,
    run: {
      ...runResult,
      id: runId,
      checkpoints: [
        ...(existingRecord?.run?.checkpoints || []),
        ...capturedCheckpoints,
      ],
    },
  });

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
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error("Usage: node dist/index.js <task-payload.json>");
    process.exit(2);
  }
  const raw = readFileSync(inputPath, "utf-8");
  const payload = JSON.parse(raw) as OmegaTaskPayload;

  try {
    await runOwlOmegaWorkflow(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit({
      type: "omega_error",
      error: msg,
    });
    process.exit(1);
  }
}

const isCliEntry = process.argv[1]?.endsWith("index.js");
if (isCliEntry) {
  main();
}
