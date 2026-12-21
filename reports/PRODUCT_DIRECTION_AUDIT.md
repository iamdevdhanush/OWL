# OWL — Product Direction Audit

**Date:** 2026-12-21  
**Repository:** `D:\OWL`  
**Objective:** Realign OWL with its core product vision: an autonomous overnight software engineering agent that receives a task at night, works independently within authorised boundaries, and delivers verified results with an evidence-backed Morning Report.

---

## 1. Current Architecture Summary

- **Frontend (`apps/web/`):** Next.js 15 Tactical Editorial UI (`page.tsx`, `OwlShell.tsx`). Supports auth, Demo Mode, task creation, SSE live stream, approvals, verification, and morning reports.
- **Control Plane (`apps/api/`):** FastAPI + SQLAlchemy + Alembic (`0001_initial`, `0002_trust_ledger_immutability`). Persists `User`, `Repository`, `Task`, `TaskPlan`, `WorkflowStep`, `Checkpoint`, `TaskEvent` (append-only Trust Ledger), `FileChange`, `TestResult`, `SonarAnalysis`, `Approval`, and `Report`.
- **Execution Runner (`apps/runner/runner.py`):** Polls `/runner/next-task`, prepares isolated `owl/task-*` Git branches, runs a 10s heartbeat thread, spawns Node `omega-runtime/dist/index.js`, and ingests events/checkpoints/diffs/verification.
- **Omega Runtime (`apps/runner/omega-runtime/src/index.ts`):** Compiles a `@future-agi/omega-core` `AgentWorkflowRunner` graph (`inputStep`, `toolStep`, `waitStep`, `outputStep`) with `FileWorkflowRunStore` per-superstep checkpointing and `runner.resume()`.
- **Capability Dispatcher (`apps/runner/capability_exec.py`):** Invoked by Omega's `owl_capability_exec` tool to execute `planner`, `investigator`, `coding` (Tirion CLI), `testing` (Docker `owl-sandbox:latest`), `security`, and `auditor` (SonarQube / SonarCloud).

---

## 2. What Genuinely Works Today

1. **Durable Superstep Checkpointing & Crash Recovery:** `omega-runtime` persists every superstep to `FileWorkflowRunStore` and passes `3/3` tests including `SIGKILL` mid-step resume; API `reconcile_stale_tasks` detects expired 30s leases and transitions orphaned `RUNNING` tasks to `RECOVERING`.
2. **Git Branch Isolation & Diff Capture:** `git_ops.py` creates `owl/task-<id>` branches, records `base_commit_sha`, and collects actual modified/added/deleted file diffs.
3. **Tirion Headless Execution:** `tirion.py` invokes `tirion --cd ... --prompt ... --format result-json --prompt-permission-mode fail-on-ask` with secret env stripping and path-containment validation.
4. **Docker Sandbox Testing:** `sandbox.py` runs `pytest` inside `owl-sandbox:latest` (`--network=none`, `--cap-drop=ALL`, stripped env, no `docker.sock`).
5. **Trust Ledger & Approval Gate:** `task_events` is protected by SQLite/PostgreSQL immutability triggers, and `waitStep` pauses execution until human approval.

---

## 3. Gaps, Placeholders & Misleading Behaviour Found

| Area | Current State in Code | Why It Breaks the Overnight Product Vision |
| :--- | :--- | :--- |
| **`investigator` capability** (`capability_exec.py:61-63`) | Only lists up to 50 file paths (`repo_path.rglob("*")[:50]`). | Does not actually inspect code, detect bugs, check syntax/anti-patterns, or discover failing tests. |
| **`planner` capability** (`capability_exec.py:34-59`) | When `SONARCLOUD_PROJECT_KEY` is unset, returns `"Execution plan validated by Omega workflow."` | Does not prioritize investigator findings or pass concrete target issues to Tirion. |
| **`security` capability** (`capability_exec.py:114-116`) | 1-line stub returning `ok: True`. | Misleadingly claims a security audit completed without scanning anything. |
| **Job Lifecycle States** (`models.py:37-49`, `runner.py`) | Uses `RUNNING` for everything after claim; lacks explicit `INVESTIGATING`, `EXECUTING`, `TESTING`, `BLOCKED`, `INTERRUPTED` stage updates. | Users cannot tell at a glance what stage an overnight job is actually in. |
| **Execution Timeout** (`runner.py`) | `max_duration_seconds` is stored on `Task` (`21600`), **but never enforced** in `runner.py`. | A hung step can block the runner indefinitely instead of timing out cleanly. |
| **Morning Report** (`trust_ledger.py:73-209`) | Missing Investigation findings, runtime duration, branch/commit metadata, and Recommendations sections. | Does not deliver a complete, structured morning briefing. |
| **Frontend UX** (`apps/web/src/app/page.tsx`) | Command HUD lacks max runtime constraint input; Active Jobs don't show current stage/agent/runtime/heartbeat; Reports tab has no job selector; Verification tab mixes general task status with test/Sonar status. | Feels like a generic task dashboard rather than an overnight autonomous engineering agent. |

---

## 4. Components Preserved vs. Modified

- **Preserved:** FastAPI auth & least-privilege clamping, `owl-sandbox:latest` Docker isolation, `tirion.py` headless CLI & secret stripping, `sonarcloud.py` / `sonarqube.py` clients, `FileWorkflowRunStore` superstep persistence, `task_events` immutability triggers, and OWL's Tactical Editorial visual identity.
- **Modified:**
  1. `apps/api/app/db/models.py` + Alembic migration `0003`: canonical overnight job lifecycle states (`INVESTIGATING`, `PLANNING`, `AWAITING_APPROVAL`, `EXECUTING`, `TESTING`, `VERIFYING`, `BLOCKED`, `INTERRUPTED`) + `last_heartbeat_at` / `current_stage` / `current_agent` tracking.
  2. `apps/runner/capability_exec.py` & `apps/runner/runner.py`: real static/test investigation, finding prioritization, real security hygiene scan, stage transition reporting, and `max_duration_seconds` timeout enforcement.
  3. `apps/api/app/services/trust_ledger.py`: full 7-section Morning Report backed by real execution data.
  4. `apps/web/src/app/page.tsx` & `OwlShell.tsx`: **CREATE OVERNIGHT JOB** primary flow, live stage/agent/runtime/heartbeat monitoring, accurate `PASSED`/`FAILED`/`NOT RUN`/`UNKNOWN`/`BLOCKED` verification badges, and Morning Report selector.

