# OWL — Six-Hour Night Shift Endurance Runbook

## 1. Prerequisites Before Launching
- **Windows Power & Network:** Plug laptop/PC into AC power and ensure Windows is set not to sleep/hibernate during the 6-hour window (check Windows Settings -> Power & Battery).
- **Docker Desktop:** Running and healthy (`docker info` succeeds).
- **Standalone Terminal:** Open a **new, independent Windows PowerShell or Windows Terminal window** directly from the Windows Start Menu (never from an Antigravity-managed shell).

---

## 2. Independent Launch Command (Official 6-Hour Run)

Copy and paste into your standalone PowerShell window:

```powershell
Set-Location D:\OWL
.\scripts\launch_six_hour_endurance.ps1 -Mode official -DurationSeconds 21600 -ExpectedCommit a0a7402422d72f308c33fba0e2391780578b1757
```

*(If you freeze a newer commit on `main` before launching, pass that commit SHA to `-ExpectedCommit`.)*

---

## 3. Evidence Output Structure

```text
D:\OWL\runs\
  preflight\<run_id>\          # Smoke tests (never mixed with official evidence)
  evidence\<run_id>\           # Per-run official archive + api/runner logs
  endurance-events.jsonl       # Official structured JSONL event log
  night-shift.log              # Official human-readable log
  session-summary.json         # Official run summary (start/end, elapsed, counts, SHA)
```

---

## 4. Success Criteria
The 6-hour qualification run is valid **only if**:
1. `actual_elapsed_seconds >= 21600` in `runs/session-summary.json`.
2. `final_status == "COMPLETED"` with genuine `task_started` / `task_finished` / `heartbeat` events.
3. Zero human intervention occurred during the run.
4. `commit_sha` matches the frozen repository commit.
5. `session-summary.json` counts match `endurance-events.jsonl`.

---

## 5. Rollback / Cleanup
- Press `Ctrl+C` in the standalone PowerShell window; the `finally` block stops `runner.py` and `uvicorn`, and the Python harness writes `endurance_interrupted` + `session-summary.json`.
- To revert endurance script edits if needed: `git checkout -- scripts/run_six_hour_endurance.py` and remove `scripts/launch_six_hour_endurance.ps1`.

