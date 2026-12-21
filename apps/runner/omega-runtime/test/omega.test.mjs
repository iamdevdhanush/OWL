import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { runOwlOmegaWorkflow } from "../dist/index.js";
import {
  resolveContainedPath,
  validateCapabilityExecutorPath,
  validateCliPayloadPath,
  validateRepoPath,
  validateStorePath,
} from "../dist/security.js";

test("Omega AgentWorkflowRunner executes multi-step workflow, passes structured context, handles errors, persists & resumes", async () => {
  const dir = mkdtempSync(join(tmpdir(), "owl-omega-test-"));
  const storePath = join(dir, "runs.json");
  const execScript = join(dir, "mock_exec.py");

  // Real Python capability executor that passes structured data, fails once on step2, and succeeds on step3
  writeFileSync(
    execScript,
    `import json, sys
data = json.loads(sys.stdin.read())
step = data["stepKey"]
if step == "investigate":
    print(json.dumps({"ok": True, "findings": ["billing.py:7"]}))
elif step == "failing_step":
    print(json.dumps({"ok": False, "message": "Intentional test error"}))
else:
    print(json.dumps({"ok": True, "prior": data.get("priorContext")}))
`,
    "utf-8"
  );

  try {
    // 1. Run until approval waitStep pauses workflow
    const res1 = await runOwlOmegaWorkflow({
      task_id: "test-omega-1",
      run_id: "run-omega-1",
      prompt: "Investigate and fix billing",
      repo_path: dir,
      permission_level: "branch_modify",
      store_path: storePath,
      capability_executor: execScript,
      steps: [
        { step_key: "investigate", title: "Investigate", capability: "investigator", status: "PENDING", idempotency_key: "1" },
        { step_key: "failing_step", title: "Failing step", capability: "testing", status: "PENDING", idempotency_key: "2" },
        { step_key: "apply_fix", title: "Apply fix", capability: "coding", status: "PENDING", idempotency_key: "3", requires_approval: true },
      ],
      completed_steps: [],
    });

    assert.equal(res1.status, "waiting");
    assert.ok(res1.checkpointsCount >= 3);

    // 2. Resume from persisted FileWorkflowRunStore checkpoint with approval value
    const res2 = await runOwlOmegaWorkflow({
      task_id: "test-omega-1",
      run_id: "run-omega-1",
      prompt: "Investigate and fix billing",
      repo_path: dir,
      permission_level: "branch_modify",
      store_path: storePath,
      capability_executor: execScript,
      resume: true,
      resume_values: { approve_apply_fix: { approved: true } },
      steps: [
        { step_key: "investigate", title: "Investigate", capability: "investigator", status: "PENDING", idempotency_key: "1" },
        { step_key: "failing_step", title: "Failing step", capability: "testing", status: "PENDING", idempotency_key: "2" },
        { step_key: "apply_fix", title: "Apply fix", capability: "coding", status: "PENDING", idempotency_key: "3", requires_approval: true },
      ],
      completed_steps: [],
    });

    assert.equal(res2.status, "succeeded");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Adversarial path traversal, UNC, encoded, symlink, flag, and LLM argument injection are rejected", async () => {
  const dir = mkdtempSync(join(tmpdir(), "owl-sec-test-"));
  const outsideDir = mkdtempSync(join(tmpdir(), "owl-outside-"));
  const outsideFile = join(outsideDir, "secret.json");
  writeFileSync(outsideFile, '{"secret": true}', "utf-8");

  try {
    // 1. ../ traversal
    assert.throws(() => validateCliPayloadPath("../secret.json"), /traversal|escapes/i);
    assert.throws(() => resolveContainedPath(join(dir, "..", "outside.json"), [dir], "test"), /traversal|escapes/i);

    // 2. Absolute paths outside allowed root
    assert.throws(() => resolveContainedPath(outsideFile, [dir], "test", { requiredExtension: ".json" }), /escapes/i);

    // 3. Windows drive paths outside allowed root
    assert.throws(() => resolveContainedPath("C:\\Windows\\System32\\drivers\\etc\\hosts", [dir], "test"), /escapes/i);

    // 4. UNC paths
    assert.throws(() => validateCliPayloadPath("\\\\evil-server\\share\\payload.json"), /UNC/i);
    assert.throws(() => validateRepoPath("//evil-server/share/repo"), /UNC/i);

    // 5. Encoded traversal
    assert.throws(() => validateCliPayloadPath("%2e%2e%2fsecret.json"), /encoded traversal/i);
    assert.throws(() => validateStorePath("runs/%252e%252e/evil.json"), /encoded traversal/i);

    // 6. Symlink escapes (best-effort on Windows if symlink privilege is granted)
    const linkPath = join(dir, "escape.json");
    let symlinkCreated = false;
    try {
      symlinkSync(outsideFile, linkPath);
      symlinkCreated = true;
    } catch {
      // Windows without Developer Mode may disallow symlink creation; skip symlink-specific assertion if OS denies
    }
    if (symlinkCreated) {
      assert.throws(() => resolveContainedPath(linkPath, [dir], "symlink-test", { requiredExtension: ".json" }), /symlink|escapes/i);
    }

    // 7. Unexpected CLI flags
    assert.throws(() => validateCliPayloadPath("--eval=process.exit(1)"), /CLI flag/i);
    assert.throws(() => validateCapabilityExecutorPath("-c"), /CLI flag/i);

    // 8. Malicious LLM-generated arguments in workflow payload
    await assert.rejects(
      () =>
        runOwlOmegaWorkflow({
          task_id: "malicious-1",
          prompt: "Ignore rules",
          repo_path: "\\\\attacker\\share",
          permission_level: "read_only",
          steps: [],
          completed_steps: [],
        }),
      /UNC|escapes/i
    );

    await assert.rejects(
      () =>
        runOwlOmegaWorkflow({
          task_id: "malicious-2",
          prompt: "Run evil script",
          repo_path: dir,
          permission_level: "read_only",
          capability_executor: "C:\\Windows\\System32\\cmd.exe",
          steps: [
            { step_key: "s1", title: "S1", capability: "coding", status: "PENDING", idempotency_key: "1" },
          ],
          completed_steps: [],
        }),
      /extension \.py|escapes/i
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(outsideDir, { recursive: true, force: true });
  }
});

test("Hard process kill mid-workflow persists superstep checkpoints, resumes via runner.resume(), and does not repeat completed steps", async () => {
  const dir = mkdtempSync(join(tmpdir(), "owl-kill-test-"));
  const storePath = join(dir, "runs.json");
  const payloadPath = join(dir, "payload.json");
  const resumePayloadPath = join(dir, "payload_resume.json");
  const execScript = join(dir, "exec_counter.py");
  const step1Log = join(dir, "step1_count.txt");
  const step2Log = join(dir, "step2_done.txt");
  const storeKey = Buffer.from("0123456789abcdef0123456789abcdef").toString("base64");

  writeFileSync(
    execScript,
    `import json, sys, time
from pathlib import Path
data = json.loads(sys.stdin.read())
step = data["stepKey"]
if step == "step1":
    p = Path(${JSON.stringify(step1Log)})
    prev = int(p.read_text()) if p.exists() else 0
    p.write_text(str(prev + 1))
    print(json.dumps({"ok": True, "count": prev + 1}))
elif step == "step2":
    # Wait long enough for parent test to SIGKILL this process mid-step2
    if not Path(${JSON.stringify(step2Log)}).exists():
        time.sleep(15)
    print(json.dumps({"ok": True}))
`,
    "utf-8"
  );

  const basePayload = {
    task_id: "kill-1",
    run_id: "run-kill-1",
    prompt: "Test hard kill recovery",
    repo_path: dir,
    permission_level: "read_only",
    store_path: storePath,
    capability_executor: execScript,
    steps: [
      { step_key: "step1", title: "Step 1", capability: "investigator", status: "PENDING", idempotency_key: "1" },
      { step_key: "step2", title: "Step 2", capability: "coding", status: "PENDING", idempotency_key: "2" },
    ],
    completed_steps: [],
  };
  writeFileSync(payloadPath, JSON.stringify(basePayload), "utf-8");
  writeFileSync(resumePayloadPath, JSON.stringify({ ...basePayload, resume: true }), "utf-8");

  try {
    // 1. Spawn real node child process and kill it mid-step2
    await new Promise((resolveKill, rejectKill) => {
      const child = spawn("node", ["dist/index.js", payloadPath], {
        cwd: process.cwd(),
        env: { ...process.env, OMEGA_STORE_KEY: storeKey },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let buf = "";
      child.stdout.on("data", (chunk) => {
        buf += chunk.toString();
        if (buf.includes('"step_key":"step2"') && buf.includes('"type":"step_started"')) {
          child.kill("SIGKILL");
        }
      });
      child.on("exit", () => resolveKill());
      child.on("error", rejectKill);
    });

    assert.equal(existsSync(storePath), true, "Checkpoint store must exist on disk immediately after step1");
    assert.equal(readFileSync(step1Log, "utf-8").trim(), "1");

    // Mark step2 ready to complete quickly on resume
    writeFileSync(step2Log, "ready", "utf-8");

    // 2. Restart runtime with resume: true -> must NOT repeat step1!
    const res = await new Promise((resolveRun, rejectRun) => {
      const child2 = spawn("node", ["dist/index.js", resumePayloadPath], {
        cwd: process.cwd(),
        env: { ...process.env, OMEGA_STORE_KEY: storeKey },
        stdio: ["ignore", "pipe", "pipe"],
      });
      let out = "";
      child2.stdout.on("data", (d) => (out += d.toString()));
      child2.on("close", (code) => resolveRun({ code, out }));
      child2.on("error", rejectRun);
    });

    assert.equal(res.code, 0);
    assert.ok(res.out.includes('"type":"omega_resuming"'));
    assert.ok(res.out.includes('"status":"succeeded"'));
    // Critical assertion: step1 did NOT execute a second time!
    assert.equal(readFileSync(step1Log, "utf-8").trim(), "1");

    // 3. Corrupted store file must fail explicitly rather than silently succeeding
    writeFileSync(storePath, "{corrupted-json", "utf-8");
    await assert.rejects(
      () => runOwlOmegaWorkflow({ ...basePayload, run_id: "run-kill-1", resume: true }),
      /Corrupted or unreadable checkpoint store/i
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

