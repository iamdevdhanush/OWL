# OWL — Phase 1 Endurance Infrastructure Audit

**Date:** 2026-12-21  
**Target:** Six-hour unattended Night Shift execution (`21,600` seconds)

---

## 1. Root Cause of Previous Endurance Failure

On `2026-12-18T13:46:01Z`, `scripts/run_six_hour_endurance.py` (`PID 20816`), `uvicorn` (`PID 1448`), and `runner.py` were launched via `Start-Process` from inside an Antigravity-managed shell.
- `reports/logs/endurance_api.out.log` confirms the harness registered `endurance@owl.local`, created a repository, started task `fdf05e1d-6760-4cc5-a99d-8126c8b39a0e`, and recorded 3 Omega checkpoints.
- When the Antigravity `run_command` tool exited, Windows closed its associated **Job Object** (`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`), immediately terminating all child processes (`uvicorn`, `runner.py`, and `run_six_hour_endurance.py`).
- Because `run_six_hour_endurance.py` lacked `SIGINT`/`SIGTERM` handlers, `session-summary.json`, and periodic heartbeats, `reports/six_hour_endurance.jsonl` stopped after 1 line (`endurance_started`).

---

## 2. Execution Chain & Windows Lifecycle Risks Identified

1. **Windows Job Object Termination:** Any process spawned from an IDE/agent runner inherits its Job Object unless launched by the user in an independent Windows Terminal / PowerShell session.
2. **Evidence Isolation:** The old script wrote directly to `reports/six_hour_endurance.jsonl` without separating `runs/preflight/` from official `runs/evidence/` (`endurance-events.jsonl`, `night-shift.log`, `session-summary.json`).
3. **Missing Heartbeats & Signal Handling:** No periodic `heartbeat` events were emitted during polling/sleep, and no graceful shutdown handler wrote `endurance_interrupted` or `session-summary.json`.
4. **JWT Token Refresh:** While `create_access_token` defaults to `24h` (`expires_minutes=1440`), long runs should re-authenticate automatically on `401`.
5. **System Power / Sleep & Docker Desktop:** Windows sleep/hibernation or Docker Desktop suspension can pause `owl-postgres-1`, `owl-sonarqube-1`, and `owl-sandbox:latest`.

---

## 3. Minimal Endurance Remediations Applied

1. **Updated `scripts/run_six_hour_endurance.py`:**
   - Added `--mode preflight|official`, `--duration-seconds`, `--heartbeat-seconds`, `--interval-seconds`, `--permission-level`, `--repo-path`, and `--run-id`.
   - Separated outputs into `runs/preflight/<run_id>/` and `runs/evidence/<run_id>/` (with official runs mirrored to `runs/endurance-events.jsonl`, `runs/night-shift.log`, and `runs/session-summary.json`).
   - Added unique `event_id`s, UTC ISO-8601 timestamps, `commit_sha`, periodic `heartbeat` events, `401` re-authentication, secret redaction, `SIGINT`/`SIGTERM` handling, and `session-summary.json` generation.
2. **Created `scripts/launch_six_hour_endurance.ps1`:**
   - Independent PowerShell launcher that verifies Git `HEAD` SHA, loads `.env` without printing secrets, verifies Docker & starts `postgres` + `sonarqube`, runs `check_prerequisites.py` and `alembic upgrade head`, starts `uvicorn` and `runner.py` in the user's standalone terminal, runs `run_six_hour_endurance.py`, and cleans up child processes on exit.

