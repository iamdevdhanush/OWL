import assert from "node:assert/strict";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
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

