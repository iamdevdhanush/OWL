# OWL — Crash Recovery Report

**Status:** `VERIFIED` (Real Process Kill + Backend Restart)

## Procedure Executed (`run_phase3_fault.py`, `task-518`)
1. Started real `uvicorn` (`:8018`) and `runner.py` (`fault-runner-1`) subprocesses against an isolated Git repository (`fault-repo`).
2. Submitted and started a bug-fixing task.
3. Polled `/api/v1/tasks/{tid}/events` until `step_started` (`capability == "coding"`) was observed.
4. Terminated the runner process (`runner_proc.kill()`) mid-execution.
5. Confirmed task remained `RUNNING` with `verification_status: NOT_RUN` (never falsely marked `COMPLETED`).
6. Waited 31s for the 30s runner lease to expire, restarted `uvicorn`, and confirmed startup `reconcile_stale_tasks` transitioned the task to `RECOVERING`.
7. Started a second `runner.py` process (`runner_proc2`), which claimed the `RECOVERING` task, resumed Omega from `FileWorkflowRunStore`, completed Tirion coding + Docker `pytest` + SonarQube, and finished `COMPLETED` / `VERIFIED`.

## Observed Evidence
- `KILLED_MID_RUN: True MID_STATE: RUNNING MID_VER: NOT_RUN`
- `AFTER_BACKEND_RESTART_STATE: RECOVERING`
- `FINAL_STATE: COMPLETED VERIFICATION: VERIFIED RECOVERY_EVENTS: 2 TOTAL_EVENTS: 28`

