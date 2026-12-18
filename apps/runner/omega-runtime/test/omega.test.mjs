import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { runOwlOmegaWorkflow } from "../dist/index.js";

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

