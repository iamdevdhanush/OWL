export const DEMO_BANNER_TEXT =
  "DEMO ENVIRONMENT · SIMULATED ACTIVITY — Workspace: Nexus Commerce. No real background execution, external API calls, Docker runs, or SonarQube scans are performed.";

export const DEMO_STORAGE_KEY = "owl_nexus_demo_state_v1";

export interface DemoFinding {
  id: string;
  code: string;
  category: string;
  severity: "Critical" | "High" | "Medium";
  title: string;
  description: string;
  impact: string;
  evidenceRef: string;
  proposedRemediation: string[];
  status: string;
  relatedArtifact: string;
}

export interface DemoAgentParticipant {
  id: "omega" | "tirion" | "docker" | "sonarqube" | "trust_ledger";
  name: string;
  role: string;
  simulationLabel: string;
  status: string;
  summary: string;
  responsibilities: string[];
  outputs: string[];
}

export interface DemoTimelineEvent {
  id: string;
  time: string;
  title: string;
  actor: string;
  phase: string;
  detail: string;
  relatedRef?: string;
}

export interface DemoTrustLedgerRecord {
  eventId: string;
  timestamp: string;
  actor: string;
  eventType:
    | "MISSION_CREATED"
    | "INVESTIGATION_STARTED"
    | "REPOSITORY_PROFILE_GENERATED"
    | "FINDING_IDENTIFIED"
    | "PLAN_CREATED"
    | "PLAN_APPROVED"
    | "ARTIFACT_PREPARED"
    | "VALIDATION_STARTED"
    | "VALIDATION_FAILED"
    | "REMEDIATION_PREPARED"
    | "VALIDATION_COMPLETED"
    | "QUALITY_REVIEW_COMPLETED"
    | "MORNING_REPORT_GENERATED";
  description: string;
  relatedRef: string;
  simulationStatus: "SIMULATED";
}

export interface DemoUiState {
  activeTab: "mission" | "findings" | "agents" | "timeline" | "validation" | "deliverables" | "report";
  selectedFindingId: string;
  selectedAgentId: DemoAgentParticipant["id"];
  selectedArtifactFilename: string;
  expandedLedgerIds: string[];
  reviewedFindingIds: string[];
}

export const DEFAULT_DEMO_UI_STATE: DemoUiState = {
  activeTab: "mission",
  selectedFindingId: "finding-01",
  selectedAgentId: "omega",
  selectedArtifactFilename: "ENGINEERING_ASSESSMENT.md",
  expandedLedgerIds: ["TL-001", "TL-008"],
  reviewedFindingIds: [],
};

export const DEMO_WORKSPACE = {
  name: "Nexus Commerce",
  industry: "E-commerce infrastructure / SaaS",
  environment: "Nexus Commerce Demo Repository",
  executionMode: "Demonstration simulation",
};

export const DEMO_REPO = {
  id: "demo-repo-nexus",
  name: "platform-core",
  owner_name: "nexus-commerce",
  source_type: "demo_simulation",
  local_path: "demo/nexus-commerce (Simulated Repository)",
  default_branch: "main",
  permission_level: "branch_modify",
  connection_status: "connected",
  is_demo: true,
  last_synced_at: "2026-12-20T22:42:00Z",
};

export const DEMO_MISSION = {
  id: "demo-mission-nexus-01",
  title: "Prepare Nexus Commerce for its next traffic surge",
  description:
    "Conduct a comprehensive engineering readiness assessment of the Nexus Commerce platform. Investigate its backend architecture, identify security weaknesses, performance bottlenecks, database inefficiencies, reliability gaps, and observability issues.\n\nDevelop a prioritised remediation plan and demonstrate how the engineering team should address the identified problems.\n\nPrepare an implementation package covering API hardening, database optimisation, background job reliability, observability, deployment safety, and automated testing.\n\nDeliver a complete engineering report with findings, proposed changes, implementation artifacts, validation evidence, unresolved risks, and recommendations for the next engineering cycle.\n\nThe final deliverable should be suitable for review by the engineering lead.",
  priority: "Critical",
  deadline: "08:00 AM",
  workspace: "Nexus Commerce",
  environment: "Nexus Commerce",
  executionMode: "Autonomous Overnight",
  completionStatus: "Completed",
  summary:
    "Overnight engineering readiness assessment completed across 5 risk areas. Produced 8 technical deliverables, validation rerun evidence, and an executive morning handoff.",
};

export const DEMO_TASK = {
  id: "demo-mission-nexus-01",
  title: DEMO_MISSION.title,
  prompt: DEMO_MISSION.description,
  category: "overnight_readiness",
  repository_id: DEMO_REPO.id,
  repository_name: "Nexus Commerce (platform-core)",
  branch: "main",
  working_branch: "owl/demo-nexus-traffic-readiness",
  permission_level: "branch_modify",
  execution_mode: "simulation",
  state: "COMPLETED",
  verification_status: "VERIFIED",
  risk_level: "critical",
  selected_capabilities: ["planner", "investigator", "coding", "testing", "auditor"],
  is_demo: true,
  result_summary:
    "[SIMULATED] Prepared Nexus Commerce readiness assessment: 5 findings, 8 deliverables, simulated validation rerun, and morning handoff.",
  created_at: "2026-12-20T22:42:00Z",
  started_at: "2026-12-20T22:42:00Z",
  completed_at: "2026-12-21T03:55:00Z",
  steps: [
    { id: "ds1", step_key: "investigate", step_order: 1, title: "Map repository architecture & risk surface", capability: "investigator", status: "COMPLETED" },
    { id: "ds2", step_key: "plan", step_order: 2, title: "Prioritise 5 findings & prepare execution plan", capability: "planner", status: "COMPLETED" },
    { id: "ds3", step_key: "artifacts", step_order: 3, title: "Prepare remediation proposals & 8 deliverables", capability: "coding", status: "COMPLETED" },
    { id: "ds4", step_key: "validate", step_order: 4, title: "Run simulated container validation & rerun", capability: "testing", status: "COMPLETED" },
    { id: "ds5", step_key: "audit", step_order: 5, title: "Compile simulated quality review & Morning Report", capability: "auditor", status: "COMPLETED" },
  ],
  file_changes: [
    {
      id: "dfc1",
      file_path: "src/api/routes/orders.py (Simulated Proposal)",
      change_type: "proposed",
      diff_text:
        "- @router.post('/v1/orders')\n- async def create_order(payload: dict):\n+ @router.post('/v1/orders', response_model=OrderResponse)\n+ async def create_order(payload: StrictCreateOrderRequest):",
    },
    {
      id: "dfc2",
      file_path: "migrations/0015_order_lookup_indexes.sql (Simulated Proposal)",
      change_type: "proposed",
      diff_text:
        "+ CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_customer_created_at\n+   ON orders (customer_id, created_at DESC);",
    },
  ],
  checkpoints: [
    {
      id: "dcp1",
      state: "SIMULATED_COMPLETE",
      completed_steps: ["investigate", "plan", "artifacts", "validate", "audit"],
      pending_steps: [],
      git_ref: "owl/demo-nexus-traffic-readiness",
      created_at: "2026-12-21T03:55:00Z",
    },
  ],
  approvals: [],
};

export const DEMO_AGENTS: DemoAgentParticipant[] = [
  {
    id: "omega",
    name: "OMEGA",
    role: "Investigation & Orchestration",
    simulationLabel: "SIMULATED ACTIVITY",
    status: "COMPLETED (SIMULATED)",
    summary:
      "Mapped the Nexus Commerce repository profile, identified 5 material engineering risks, sequenced the remediation plan, and coordinated simulated handoffs.",
    responsibilities: [
      "Understand the assignment and Critical 08:00 AM deadline.",
      "Inspect the simulated Nexus Commerce repository profile.",
      "Identify engineering risks across API, database, workers, observability, and deployment.",
      "Create a prioritised execution plan and coordinate the workflow.",
    ],
    outputs: [
      "Prioritised 5-finding risk register (F-01 through F-05)",
      "Execution plan approved in simulated workflow at 11:36 PM",
      "Engineering Assessment & Deployment Readiness coordination",
    ],
  },
  {
    id: "tirion",
    name: "TIRION",
    role: "Engineering Execution",
    simulationLabel: "SIMULATED ACTIVITY",
    status: "COMPLETED (SIMULATED)",
    summary:
      "Prepared concrete implementation proposals, schema designs, SQL index migrations, retry/idempotency contracts, and observability specifications across 8 deliverables.",
    responsibilities: [
      "Prepare implementation proposals for API validation and order lookup queries.",
      "Produce structured remediation artifacts and proposed diffs.",
      "Address identified engineering issues from initial simulated validation failures.",
      "Prepare test plans and operational documentation.",
    ],
    outputs: [
      "API_SECURITY_HARDENING.md & StrictCreateOrderRequest proposal",
      "DATABASE_OPTIMIZATION.md & composite index migration proposal",
      "BACKGROUND_JOB_RELIABILITY.md & OBSERVABILITY_PLAN.md",
    ],
  },
  {
    id: "docker",
    name: "DOCKER",
    role: "Isolated Validation Environment",
    simulationLabel: "SIMULATED ACTIVITY",
    status: "COMPLETED (SIMULATED)",
    summary:
      "Represented the planned isolated validation sandbox. Simulated an initial run at 02:27 AM that surfaced 2 failing scenarios, followed by a 03:12 AM rerun after proposed fixes.",
    responsibilities: [
      "Represent the planned isolated container validation environment.",
      "Display simulated build and test outcomes cleanly.",
      "Distinguish initial failed scenarios from the simulated rerun and unexecuted live checks.",
    ],
    outputs: [
      "Initial simulated run (02:27 AM): 2 failed, 2 passed",
      "Simulated rerun (03:12 AM): 5 passed in simulation",
      "3 production-scale scenarios marked Not Executed Against Real Environment",
    ],
  },
  {
    id: "sonarqube",
    name: "SONARQUBE",
    role: "Code Quality Review",
    simulationLabel: "SIMULATED ACTIVITY",
    status: "COMPLETED (SIMULATED)",
    summary:
      "Displayed simulated static analysis findings by severity category and a clearly labelled simulated quality assessment for the Nexus Commerce review.",
    responsibilities: [
      "Display simulated static analysis findings across Critical, High, and Medium tiers.",
      "Categorise security, reliability, and maintainability signals.",
      "Present an explicit simulated quality assessment without claiming live remote scans.",
    ],
    outputs: [
      "Simulated Quality Assessment: Reviewed (5 simulated findings)",
      "Severity breakdown: 1 Critical, 2 High, 2 Medium",
      "VALIDATION_REPORT.md static-review summary",
    ],
  },
  {
    id: "trust_ledger",
    name: "TRUST LEDGER",
    role: "Simulated Evidence & Audit History",
    simulationLabel: "SIMULATED ACTIVITY",
    status: "RECORDED (SIMULATED)",
    summary:
      "Maintained an ordered, inspectable timeline of 13 simulated mission events linking every actor, timestamp, finding, and generated deliverable.",
    responsibilities: [
      "Display an ordered record of simulated mission events.",
      "Record illustrative timestamps, event types, actors, and artifact references.",
      "Provide full event inspection without claiming cryptographic immutability.",
    ],
    outputs: [
      "13 structured simulated audit records (TL-001 to TL-013)",
      "Full traceability from 10:42 PM Mission Created to 08:00 AM Handoff",
    ],
  },
];

export const DEMO_FINDINGS: DemoFinding[] = [
  {
    id: "finding-01",
    code: "F-01",
    category: "API security",
    severity: "Critical",
    title: "Insufficient request validation",
    description: "Several API endpoints accept incomplete or poorly constrained input.",
    impact:
      "Unbounded payloads, missing field constraints, and inconsistent error envelopes expose checkout and webhook routes to memory pressure, unexpected state mutations, and error-detail leakage under peak traffic.",
    evidenceRef: "src/api/routes/orders.py, src/api/routes/webhooks.py (Simulated)",
    proposedRemediation: [
      "Introduce strict request schemas.",
      "Validate payload sizes.",
      "Standardise error responses.",
      "Add negative test cases.",
    ],
    status: "Remediation Proposed (Simulated)",
    relatedArtifact: "API_SECURITY_HARDENING.md",
  },
  {
    id: "finding-02",
    code: "F-02",
    category: "Database performance",
    severity: "High",
    title: "Inefficient order lookup queries",
    description:
      "Order retrieval paths contain inefficient query patterns that could create unnecessary database load.",
    impact:
      "N+1 line-item queries and unindexed customer order sorts multiply database round trips and CPU saturation as concurrent shoppers poll order status during the traffic surge.",
    evidenceRef: "src/repositories/order_repo.py, migrations/0014_orders_schema.sql (Simulated)",
    proposedRemediation: [
      "Review query plans.",
      "Identify indexing opportunities.",
      "Reduce unnecessary database round trips.",
      "Add query performance regression tests.",
    ],
    status: "Remediation Proposed (Simulated)",
    relatedArtifact: "DATABASE_OPTIMIZATION.md",
  },
  {
    id: "finding-03",
    code: "F-03",
    category: "Background job reliability",
    severity: "High",
    title: "Unreliable retry and recovery behaviour",
    description: "Background processing requires stronger retry boundaries and failure recovery.",
    impact:
      "Unbounded retry loops amplify downstream provider outages, while missing idempotency keys and lease expirations risk duplicate notifications or permanently stuck fulfillment jobs after worker restarts.",
    evidenceRef: "src/workers/fulfillment_worker.py, src/workers/webhook_dispatcher.py (Simulated)",
    proposedRemediation: [
      "Introduce bounded retries.",
      "Add idempotency protection.",
      "Improve failure visibility.",
      "Define recovery behaviour.",
    ],
    status: "Remediation Proposed (Simulated)",
    relatedArtifact: "BACKGROUND_JOB_RELIABILITY.md",
  },
  {
    id: "finding-04",
    code: "F-04",
    category: "Observability",
    severity: "Medium",
    title: "Inconsistent request correlation",
    description: "Logs do not consistently provide a shared request identifier across service boundaries.",
    impact:
      "Operators cannot trace a failing checkout request from API ingress into asynchronous worker logs, increasing incident triage time during high-traffic windows.",
    evidenceRef: "src/middleware/logging.py, src/workers/context.py (Simulated)",
    proposedRemediation: [
      "Introduce correlation IDs.",
      "Standardise structured logging.",
      "Improve error context.",
      "Add operational dashboards.",
    ],
    status: "Remediation Proposed (Simulated)",
    relatedArtifact: "OBSERVABILITY_PLAN.md",
  },
  {
    id: "finding-05",
    code: "F-05",
    category: "Deployment safety",
    severity: "Medium",
    title: "Incomplete release verification",
    description: "Deployment preparation lacks a sufficiently comprehensive pre-release validation checklist.",
    impact:
      "Missing environment config checks, migration lock guards, and rollback drills increase the chance of a botched release right before the seasonal event.",
    evidenceRef: "scripts/deploy_release.sh, infra/release-checklist.yml (Simulated)",
    proposedRemediation: [
      "Add deployment checks.",
      "Verify configuration requirements.",
      "Document rollback procedures.",
      "Introduce release readiness criteria.",
    ],
    status: "Checklist Prepared (Simulated)",
    relatedArtifact: "DEPLOYMENT_READINESS.md",
  },
];

export const DEMO_TIMELINE: DemoTimelineEvent[] = [
  { id: "tm-01", time: "10:42 PM", title: "Mission received.", actor: "OWL Control", phase: "Intake", detail: "Nexus Commerce submitted Critical readiness mission with 08:00 AM handoff deadline.", relatedRef: "demo-mission-nexus-01" },
  { id: "tm-02", time: "10:43 PM", title: "Omega begins investigation.", actor: "OMEGA (Sim)", phase: "Investigation", detail: "Initiated simulated architecture scan across API, DB, workers, logging, and deploy scripts.", relatedRef: "TL-002" },
  { id: "tm-03", time: "10:51 PM", title: "Repository architecture mapped.", actor: "OMEGA (Sim)", phase: "Investigation", detail: "Catalogued FastAPI service routes, PostgreSQL order schema, and async worker queues.", relatedRef: "ENGINEERING_ASSESSMENT.md" },
  { id: "tm-04", time: "11:04 PM", title: "API security findings identified.", actor: "OMEGA (Sim)", phase: "Investigation", detail: "Flagged unconstrained checkout/webhook inputs and inconsistent error contracts (F-01).", relatedRef: "Finding 01" },
  { id: "tm-05", time: "11:17 PM", title: "Database performance review completed.", actor: "OMEGA (Sim)", phase: "Investigation", detail: "Identified N+1 line-item queries and missing composite order indexes (F-02).", relatedRef: "Finding 02" },
  { id: "tm-06", time: "11:29 PM", title: "Engineering plan prepared.", actor: "OMEGA (Sim)", phase: "Planning", detail: "Sequenced 5-finding remediation package across P0–P2 priorities.", relatedRef: "TL-005" },
  { id: "tm-07", time: "11:36 PM", title: "Execution plan approved in the simulated workflow.", actor: "Operator (Sim)", phase: "Approval", detail: "Simulated human gate approved remediation artifact generation.", relatedRef: "TL-006" },
  { id: "tm-08", time: "12:08 AM", title: "Tirion prepares API validation artifacts.", actor: "TIRION (Sim)", phase: "Execution", detail: "Drafted strict Pydantic schema rules, 256 KB limits, and standardised error envelope.", relatedRef: "API_SECURITY_HARDENING.md" },
  { id: "tm-09", time: "12:42 AM", title: "Database optimisation proposals prepared.", actor: "TIRION (Sim)", phase: "Execution", detail: "Authored concurrent composite index proposals and query-count regression test plan.", relatedRef: "DATABASE_OPTIMIZATION.md" },
  { id: "tm-10", time: "01:16 AM", title: "Background job reliability changes documented.", actor: "TIRION (Sim)", phase: "Execution", detail: "Specified 5-attempt exponential backoff, idempotency keys, and 60s lease recovery.", relatedRef: "BACKGROUND_JOB_RELIABILITY.md" },
  { id: "tm-11", time: "01:48 AM", title: "Observability improvements prepared.", actor: "TIRION (Sim)", phase: "Execution", detail: "Defined X-Request-ID propagation, redacted JSON logs, and alert thresholds.", relatedRef: "OBSERVABILITY_PLAN.md" },
  { id: "tm-12", time: "02:15 AM", title: "Simulated Docker validation begins.", actor: "DOCKER (Sim)", phase: "Validation", detail: "Started simulated isolated container validation against proposed test scenarios.", relatedRef: "VALIDATION_REPORT.md" },
  { id: "tm-13", time: "02:27 AM", title: "Initial validation identifies two failing scenarios.", actor: "DOCKER (Sim)", phase: "Validation", detail: "Simulated failures on extra-field rejection and N+1 order query budget.", relatedRef: "TL-009" },
  { id: "tm-14", time: "02:46 AM", title: "Proposed corrections prepared.", actor: "TIRION (Sim)", phase: "Remediation", detail: "Updated simulated proposal with extra='forbid' and eager selectinload batching.", relatedRef: "TL-010" },
  { id: "tm-15", time: "03:12 AM", title: "Simulated validation rerun completed.", actor: "DOCKER (Sim)", phase: "Validation", detail: "5 simulated scenarios passed; 3 production-scale checks marked Not Executed.", relatedRef: "VALIDATION_REPORT.md" },
  { id: "tm-16", time: "03:28 AM", title: "Simulated SonarQube review completed.", actor: "SONARQUBE (Sim)", phase: "Quality Review", detail: "Compiled simulated static-analysis breakdown across 5 findings.", relatedRef: "TL-012" },
  { id: "tm-17", time: "03:41 AM", title: "Trust Ledger updated.", actor: "TRUST LEDGER (Sim)", phase: "Audit", detail: "Finalised 13 simulated mission audit entries with artifact references.", relatedRef: "TL-013" },
  { id: "tm-18", time: "03:55 AM", title: "Morning engineering report generated.", actor: "OWL Supervisor (Sim)", phase: "Reporting", detail: "Assembled executive Morning Report and 8 inspectable deliverables.", relatedRef: "MORNING_REPORT.md" },
  { id: "tm-19", time: "08:00 AM", title: "Mission handoff available.", actor: "OWL (Sim)", phase: "Handoff", detail: "Ready for engineering lead review.", relatedRef: "MORNING_REPORT.md" },
];

export const DEMO_TRUST_LEDGER: DemoTrustLedgerRecord[] = [
  { eventId: "TL-001", timestamp: "10:42 PM", actor: "OWL_CONTROL (SIM)", eventType: "MISSION_CREATED", description: "Created simulated overnight mission: Prepare Nexus Commerce for its next traffic surge.", relatedRef: "demo-mission-nexus-01", simulationStatus: "SIMULATED" },
  { eventId: "TL-002", timestamp: "10:43 PM", actor: "OMEGA (SIM)", eventType: "INVESTIGATION_STARTED", description: "Started simulated codebase and architecture investigation for Nexus Commerce.", relatedRef: "ENGINEERING_ASSESSMENT.md", simulationStatus: "SIMULATED" },
  { eventId: "TL-003", timestamp: "10:51 PM", actor: "OMEGA (SIM)", eventType: "REPOSITORY_PROFILE_GENERATED", description: "Mapped simulated FastAPI routes, PostgreSQL order schema, and async worker queues.", relatedRef: "ENGINEERING_ASSESSMENT.md", simulationStatus: "SIMULATED" },
  { eventId: "TL-004", timestamp: "11:17 PM", actor: "OMEGA (SIM)", eventType: "FINDING_IDENTIFIED", description: "Recorded 5 simulated findings (1 Critical, 2 High, 2 Medium) across API, DB, Jobs, Observability, and Deploy.", relatedRef: "Finding 01 – Finding 05", simulationStatus: "SIMULATED" },
  { eventId: "TL-005", timestamp: "11:29 PM", actor: "OMEGA (SIM)", eventType: "PLAN_CREATED", description: "Generated prioritised remediation plan covering P0 API/DB hardening and P1/P2 reliability.", relatedRef: "ENGINEERING_ASSESSMENT.md", simulationStatus: "SIMULATED" },
  { eventId: "TL-006", timestamp: "11:36 PM", actor: "OPERATOR (SIM)", eventType: "PLAN_APPROVED", description: "Simulated workflow approval granted to prepare remediation artifacts.", relatedRef: "demo-mission-nexus-01", simulationStatus: "SIMULATED" },
  { eventId: "TL-007", timestamp: "01:48 AM", actor: "TIRION (SIM)", eventType: "ARTIFACT_PREPARED", description: "Prepared API, database, background job, observability, and deployment readiness artifacts.", relatedRef: "API_SECURITY_HARDENING.md", simulationStatus: "SIMULATED" },
  { eventId: "TL-008", timestamp: "02:15 AM", actor: "DOCKER (SIM)", eventType: "VALIDATION_STARTED", description: "Started simulated isolated container validation scenarios.", relatedRef: "VALIDATION_REPORT.md", simulationStatus: "SIMULATED" },
  { eventId: "TL-009", timestamp: "02:27 AM", actor: "DOCKER (SIM)", eventType: "VALIDATION_FAILED", description: "Initial simulated run flagged 2 failures: extra-field checkout rejection and N+1 order query count.", relatedRef: "Finding 01, Finding 02", simulationStatus: "SIMULATED" },
  { eventId: "TL-010", timestamp: "02:46 AM", actor: "TIRION (SIM)", eventType: "REMEDIATION_PREPARED", description: "Prepared strict schema extra='forbid' and selectinload query batching proposals.", relatedRef: "DATABASE_OPTIMIZATION.md", simulationStatus: "SIMULATED" },
  { eventId: "TL-011", timestamp: "03:12 AM", actor: "DOCKER (SIM)", eventType: "VALIDATION_COMPLETED", description: "Simulated rerun passed 5 scenarios; 3 production-scale scenarios marked Not Executed.", relatedRef: "VALIDATION_REPORT.md", simulationStatus: "SIMULATED" },
  { eventId: "TL-012", timestamp: "03:28 AM", actor: "SONARQUBE (SIM)", eventType: "QUALITY_REVIEW_COMPLETED", description: "Completed simulated static quality assessment across 5 findings.", relatedRef: "VALIDATION_REPORT.md", simulationStatus: "SIMULATED" },
  { eventId: "TL-013", timestamp: "03:55 AM", actor: "SUPERVISOR (SIM)", eventType: "MORNING_REPORT_GENERATED", description: "Compiled Morning Report and 8 deliverables for 08:00 AM handoff.", relatedRef: "MORNING_REPORT.md", simulationStatus: "SIMULATED" },
];

export const DEMO_VALIDATION_DETAIL = {
  disclaimer:
    "SIMULATED VALIDATION ONLY — No real Docker containers, pytest runners, or SonarQube servers were executed for this demonstration.",
  initialRun: [
    { scenario: "test_checkout_rejects_extra_fields", status: "FAILED (SIMULATED)", detail: "Accepted unknown discount_override field (Finding 01)." },
    { scenario: "test_order_history_query_budget", status: "FAILED (SIMULATED)", detail: "27 queries for 12 orders due to N+1 line-item loads (Finding 02)." },
    { scenario: "test_worker_idempotency_key_dedup", status: "PASSED (SIMULATED)", detail: "Duplicate job key skipped cleanly." },
    { scenario: "test_health_readiness_probe", status: "PASSED (SIMULATED)", detail: "Readiness endpoint returned 200 OK." },
  ],
  rerun: [
    { scenario: "test_checkout_rejects_extra_fields", status: "PASSED (SIMULATED)", detail: "Returned HTTP 422 with standardised error envelope." },
    { scenario: "test_checkout_rejects_oversized_body", status: "PASSED (SIMULATED)", detail: "Returned HTTP 413 for >256 KB payload." },
    { scenario: "test_order_history_query_budget", status: "PASSED (SIMULATED)", detail: "Reduced to 2 bounded queries per page." },
    { scenario: "test_worker_bounded_retry_backoff", status: "PASSED (SIMULATED)", detail: "Stopped after 5 attempts and moved to dead-letter." },
    { scenario: "test_correlation_id_propagation", status: "PASSED (SIMULATED)", detail: "X-Request-ID preserved from HTTP ingress to worker log." },
  ],
  notExecuted: [
    "Live PostgreSQL EXPLAIN ANALYZE on production-scale row counts",
    "Sustained peak-traffic load test against payment/shipping sandboxes",
    "Live staging deployment and <2m rollback drill",
  ],
  sonarqubeSimulated: {
    label: "SIMULATED QUALITY ASSESSMENT",
    status: "Reviewed in Simulation (5 findings)",
    breakdown: { critical: 1, high: 2, medium: 2 },
    note: "Does not replace a live SonarQube / SonarCloud scan against real Nexus Commerce source code.",
  },
};

export const DEMO_VERIFICATION = {
  task_id: "demo-mission-nexus-01",
  verification_status: "SIMULATED",
  tests: [
    {
      id: "dt-initial",
      framework: "Simulated Docker Validation (02:27 AM Initial)",
      command: "simulated: pytest tests/readiness/",
      passed: 2,
      failed: 2,
      skipped: 0,
      exit_code: 1,
      raw_output: "SIMULATED: 2 failed (extra_fields, query_budget), 2 passed",
      created_at: "2026-12-21T02:27:00Z",
    },
    {
      id: "dt-rerun",
      framework: "Simulated Docker Validation (03:12 AM Rerun)",
      command: "simulated: pytest tests/readiness/",
      passed: 5,
      failed: 0,
      skipped: 3,
      exit_code: 0,
      raw_output: "SIMULATED: 5 passed, 3 not executed against real environment",
      created_at: "2026-12-21T03:12:00Z",
    },
  ],
  sonarqube: [
    {
      id: "dsq-1",
      project_key: "nexus-commerce-demo (SIMULATED)",
      ce_task_id: "sim-ce-0328",
      status: "SIMULATED REVIEW COMPLETE",
      quality_gate_status: "SIMULATED_REVIEWED",
      bugs: 0,
      vulnerabilities: 1,
      code_smells: 4,
      security_hotspots: 1,
      findings: [],
      created_at: "2026-12-21T03:28:00Z",
    },
  ],
};
