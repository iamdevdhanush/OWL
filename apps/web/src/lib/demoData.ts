export const DEMO_BANNER_TEXT =
  "DEMO MODE — Displaying simulated sample repository data. No real code modifications or remote operations are executed.";

export const DEMO_REPO = {
  id: "demo-repo-billing",
  name: "sample-billing-service",
  owner_name: "owl-demo",
  source_type: "local",
  local_path: "packages/sample-repo",
  default_branch: "main",
  permission_level: "branch_modify",
  connection_status: "connected",
  is_demo: true,
  last_synced_at: "2026-12-18T06:00:00Z",
};

export const DEMO_TASK = {
  id: "demo-task-001",
  title: "Investigate and fix failing discount test in billing.py",
  prompt: "Investigate and fix the failing test in packages/sample-repo/test_billing.py",
  category: "testing",
  repository_id: "demo-repo-billing",
  repository_name: "sample-billing-service",
  branch: "main",
  working_branch: "owl/fix-billing-discount",
  permission_level: "branch_modify",
  execution_mode: "local",
  state: "COMPLETED",
  verification_status: "VERIFIED",
  risk_level: "medium",
  selected_capabilities: ["planner", "investigator", "coding", "testing", "auditor"],
  is_demo: true,
  result_summary: "[DEMO] Fixed percentage calculation in billing.py; 4/4 pytest tests passed.",
  created_at: "2026-12-18T05:45:00Z",
  steps: [
    { id: "s1", step_key: "understand", step_order: 1, title: "Understand request & inspect constraints", capability: "planner", status: "COMPLETED" },
    { id: "s2", step_key: "investigate", step_order: 2, title: "Inspect sample-billing-service codebase", capability: "investigator", status: "COMPLETED" },
    { id: "s3", step_key: "code_changes", step_order: 3, title: "Implement minimal fix via Tirion", capability: "coding", status: "COMPLETED" },
    { id: "s4", step_key: "run_tests", step_order: 4, title: "Execute pytest suite", capability: "testing", status: "COMPLETED" },
    { id: "s5", step_key: "quality_audit", step_order: 5, title: "Run SonarQube verification & Quality Gate", capability: "auditor", status: "COMPLETED" },
  ],
  file_changes: [
    {
      id: "fc1",
      file_path: "billing.py",
      change_type: "modified",
      diff_text: "- return round(price - percent, 2)\n+ return round(price * (1 - percent / 100.0), 2)",
    },
  ],
  checkpoints: [
    { id: "cp1", state: "COMPLETED", completed_steps: ["understand", "investigate", "code_changes", "run_tests", "quality_audit"], pending_steps: [], git_ref: "owl/fix-billing-discount", created_at: "2026-12-18T05:47:00Z" },
  ],
  approvals: [],
};

export const DEMO_VERIFICATION = {
  task_id: "demo-task-001",
  verification_status: "VERIFIED",
  tests: [
    {
      id: "t1",
      framework: "pytest",
      command: "pytest -q",
      passed: 4,
      failed: 0,
      skipped: 0,
      exit_code: 0,
      raw_output: "4 passed in 0.08s",
      created_at: "2026-12-18T05:46:30Z",
    },
  ],
  sonarqube: [
    {
      id: "sq1",
      project_key: "sample-billing-service",
      ce_task_id: "demo-ce-1",
      status: "Scan completed and passed",
      quality_gate_status: "OK",
      bugs: 0,
      vulnerabilities: 0,
      code_smells: 0,
      security_hotspots: 0,
      findings: [],
      created_at: "2026-12-18T05:46:55Z",
    },
  ],
};

