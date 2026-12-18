# OWL — Final Live Validation & Failure Investigation Report

**Date:** 2026-12-18  
**Branch:** `fix/sonarqube-cloud-remediation` (`main` untouched)

---

## 1. Docker Failure Investigation (Resolved)
- **Original Observation:** `run_sandboxed_command(Path(r'D:\OWL\packages\sample-repo'), ['pytest', '-q'])` returned `EXIT: 1, PASSED: 3, FAILED: 1`.
- **Exact Failing Test & Traceback:**
  ```text
  test_billing.py::test_calculate_discount_ten_percent FAILED [ 25%]
  >       assert calculate_discount(200.0, 10.0) == 180.0
  E       assert 190.0 == 180.0
  E        +  where 190.0 = calculate_discount(200.0, 10.0)
  test_billing.py:6: AssertionError
  ```
- **Classification:** **Expected test failure from intentional sample-repo bug** (`packages/sample-repo/billing.py` deliberately contains `return round(price - percent, 2)` for OWL's demo/vertical-slice bug-fix target). **Not** a Docker configuration, dependency, or security defect.
- **Clean Docker Verification:** Executed `run_sandboxed_command(Path(r'D:\OWL\.owl_workspaces\sample-repo-live'), ['pytest', '-v'])` (the branch fixed by Tirion) → **`CLEAN_DOCKER_EXIT: 0 PASSED: 4 FAILED: 0`** (`0.06s`).

---

## 2. Six-Hour Endurance Verification
- **Status:** **`BLOCKED`** / **`HUMAN_ACTION_REQUIRED`**
- **Investigation Finding:** Independent `Get-Process -Id 1448, 20816, 23852` returned **no running processes**. `Start-Process` processes launched inside `run_command` were terminated by the tool runner's Windows Job Object when `run_command` exited.
- **Log Evidence:** `reports/six_hour_endurance.jsonl` contains only the initial record (`{"event": "endurance_started", "duration_seconds": 21600, "pid": 20816, "timestamp": "2026-12-18T13:46:01.716438+00:00"}`); `reports/logs/endurance_runner.{out,err}.log` are empty.
- **Required Human Action:** Launch the 3 processes directly in your own Windows PowerShell terminal (outside the agent's Job Object) for 6 continuous hours:
  ```powershell
  Start-Process python -ArgumentList "-m uvicorn app.main:app --host 127.0.0.1 --port 8000" -WorkingDirectory d:\OWL\apps\api
  Start-Process python -ArgumentList "runner.py" -WorkingDirectory d:\OWL\apps\runner
  python d:\OWL\scripts\run_six_hour_endurance.py
  ```

---

## 3. SonarCloud Verification
- **Status:** **`BLOCKED`**
- **Evidence:** `SONARCLOUD_TOKEN=UNSET`. Issue `AaKJEvrdsHYeWLqgrk8T` (`python:S3516` at `apps/runner/capability_exec.py:21`) remains `OPEN` on `https://sonarcloud.io`. Local SonarQube `OK` is **not** substituted.
- **Required Human Action:** Set `$env:SONARCLOUD_TOKEN` locally and run the SonarCloud remediation workflow.

---

## 4. Tirion Security Re-Assessment
- **Status:** **`INTEGRATION_TESTED`** / **`PARTIAL`** (not OS-level process isolation)
- **What Is Protected:** `_clean_tirion_env()` strips `OWL_SECRET_KEY`, `OWL_ENCRYPTION_KEY`, `OWL_RUNNER_TOKEN`, `OWL_DATABASE_URL`, `GITHUB_TOKEN`, `SONAR_TOKEN`, `SONARCLOUD_TOKEN`, and `AWS_*`. `UNTRUSTED_REPO_PREAMBLE` frames `AGENTS.md`/`README.md` as untrusted data, and `--prompt-permission-mode fail-on-ask` blocks interactive approvals.
- **What Remains Accessible:** `tirion.exe` runs under the interactive Windows user account, retaining OS-level access to the user's profile, Tirion credential store (`google:gemini-4-hydrogen`), and user-readable host files. Prompt preambles and env filtering are **not** OS-level process isolation.
- **What the Live Adversarial Test Proved:** Against the test `AGENTS.md`/`README.md` injection repo (`task-748`), `tirion.exe` executed `0` tool calls and `LEAKED_CANARY: False`. It does **not** prove OS-level containment if `tirion.exe` were compromised.

---

## 5. Final Regression Suite Results

| Check | Command | Exit Code & Output | Status |
| :--- | :--- | :--- | :--- |
| **Python API & Security Suite** | `cd d:\OWL\apps\api && python -m pytest -v` | `exit 0` — **`11 passed, 0 failed`** | **`UNIT_TESTED` / `INTEGRATION_TESTED`** |
| **Omega Runtime & Hard-Kill** | `cd d:\OWL\apps\runner\omega-runtime && npm test` | `exit 0` — **`3 passed, 0 failed`** | **`INTEGRATION_TESTED` / `LIVE_VERIFIED`** |
| **Alembic Migrations** | `python -m alembic upgrade head` | `exit 0` — `0001_initial -> 0002_trust_ledger_immutability` | **`INTEGRATION_TESTED`** |
| **Docker Sandbox (Clean Repo)** | `run_sandboxed_command(sample-repo-live, ['pytest', '-v'])` | `exit 0` — **`4 passed, 0 failed`** | **`LIVE_VERIFIED`** |
| **Docker Sandbox (Buggy Baseline)** | `run_sandboxed_command(sample-repo, ['pytest', '-v'])` | `exit 1` — `3 passed, 1 failed` (`test_calculate_discount_ten_percent`) | **`LIVE_VERIFIED`** |
| **Next.js Production Build** | `cd d:\OWL\apps\web && npm run build` | `exit 0` | **`IMPLEMENTED`** |

---

## 6. Final Verdict

**`NOT READY`**

*(Reason: Both the 6-hour continuous endurance run—which must be launched outside the agent's Job Object—and live remote SonarCloud verification—blocked on `SONARCLOUD_TOKEN`—remain incomplete, along with human-recorded demo video and feedback form submission.)*
