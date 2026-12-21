# OWL — Realigned Overnight Autonomous Engineering Architecture

## 1. Core Concept: Overnight Job Lifecycle

Every user request creates a persistent **Overnight Job** (`Task` record) owned by the backend API and executed asynchronously by the independent Runner + Omega Coordinator—completely decoupled from browser tab lifetime.

```text
CREATED
  → INVESTIGATING   (Omega Investigator inspects repo, AST, tests, Sonar findings)
  → PLANNING        (Omega Planner prioritizes findings & builds execution plan)
  → AWAITING_APPROVAL (Optional human gate via Omega waitStep for privileged edits)
  → EXECUTING       (Tirion CLI implements minimal fix on isolated owl/task-* branch)
  → TESTING         (Docker owl-sandbox:latest executes test suite with --network=none)
  → VERIFYING       (SonarQube / SonarCloud analysis + Quality Gate check)
  → COMPLETED       (Morning Report generated from Trust Ledger + DB evidence)
```

Terminal / interruption states: `FAILED`, `BLOCKED`, `CANCELLED`, `INTERRUPTED`, `PARTIALLY_COMPLETED`, `RECOVERING`.

---

## 2. Component Responsibilities

1. **Omega Coordinator (`apps/runner/omega-runtime/src/index.ts`):**
   - Compiles the job's step graph into `@future-agi/omega-core` `AgentWorkflowRunner`.
   - Passes structured `priorContext` between stages (Investigation findings → Planner prioritized target → Tirion coding prompt → Docker testing → SonarQube verification).
   - Persists `FileWorkflowRunStore` checkpoints on every superstep (`durability: "sync"`).
   - Pauses at `waitStep` when human authorization is required and resumes via `runner.resume()`.
2. **Tirion Coding Worker (`apps/runner/integrations/tirion.py`):**
   - Receives structured task + investigation context from Omega.
   - Executes on isolated `owl/task-<id>` Git branch with `--prompt-permission-mode fail-on-ask` and stripped control-plane secrets.
   - Records files changed, Git diff, session ID, exit code, and errors.
3. **Verification Layer (`apps/runner/sandbox.py`, `integrations/sonarqube.py`, `integrations/sonarcloud.py`):**
   - **Docker:** Mandatory isolated test execution (`--network=none`, `--cap-drop=ALL`, resource limits).
   - **SonarQube:** Real scanner submission, CE task polling, Quality Gate retrieval, and explicit `PASSED` / `FAILED` / `NOT RUN` / `BLOCKED` reporting.
4. **Trust Ledger & Morning Report (`apps/api/app/services/trust_ledger.py`):**
   - Append-only `task_events` table protected by DB triggers.
   - Structured 7-section Morning Report: **Job Summary**, **Investigation**, **Implementation**, **Testing**, **Verification**, **Failures & Blockers**, **Recommendations**.
5. **Frontend (`apps/web/src/app/page.tsx`):**
   - Primary action: **CREATE OVERNIGHT JOB** (task description, repository, branch/workspace, permission level, max runtime constraint).
   - Active jobs show stage, active agent, runtime, last heartbeat, and independent Test vs. SonarQube statuses.
   - Dedicated **Morning Reports** view with job selector and Markdown export.

