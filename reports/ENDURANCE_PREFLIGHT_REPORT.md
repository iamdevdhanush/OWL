# OWL — Endurance Preflight Report

**Date:** 2026-12-21  
**Preflight Run ID:** `owl-preflight-20261221T104635Z-d938b0`  
**Evidence Directory:** `D:\OWL\runs\preflight\owl-preflight-20261221T104635Z-d938b0\`

---

## 1. Dependency Verification

| Dependency | Result | Details |
| :--- | :--- | :--- |
| **Python** | **PASS** | `3.10.6` |
| **Node.js / npm** | **PASS** | `node.EXE`, `npm.CMD` available |
| **Omega Runtime** | **PASS** | `apps/runner/omega-runtime/dist/index.js` built |
| **Tirion CLI** | **PASS** | `C:\Users\Admin\AppData\Local\Programs\tirion\tirion.EXE` |
| **Docker Desktop & Sandbox** | **PASS** | Engine `29.5.3`, `owl-sandbox:latest` (`212MB`) |
| **PostgreSQL & SonarQube** | **PASS** | `owl-postgres-1` (healthy, `:5432`), `owl-sonarqube-1` (`:9000`, reachable) |
| **Alembic Migrations** | **PASS** | Current (`python -m alembic current` exit `0`) |
| **Environment Credentials** | **PARTIAL** | `.env` has `SONAR_HOST_URL` & `SONAR_TOKEN` set; `SONARCLOUD_TOKEN` unset |
| **Native `sonar-scanner`** | **INFO** | Not installed on host PATH; `sonarqube.py` falls back to Docker `sonarsource/sonar-scanner-cli` |
| **Disk Space (`D:`)** | **PASS** | `69.37 GB` free |

---

## 2. Short Smoke Test Execution (Not Official 6-Hour Evidence)

- **Command:** `python D:\OWL\scripts\run_six_hour_endurance.py --mode preflight --duration-seconds 90 --heartbeat-seconds 30 --interval-seconds 10`
- **Exit Code:** `0`
- **Start / End (UTC):** `2026-12-21T10:46:35.595539+00:00` → `2026-12-21T10:48:38.254945+00:00` (`122.7s`)
- **Commit SHA Recorded:** `a0a7402422d72f308c33fba0e2391780578b1757`
- **Tasks Executed:** `3` (`bd819db3`, `72720a20`, `c217df38`) — all `3` finished `COMPLETED` / `VERIFIED`, `0` failed, `0` interrupted.

---

## 3. Logging Integrity Verification

- **Total Events:** `12` (`endurance_started`, `3x task_started`, `4x heartbeat`, `3x task_finished`, `endurance_completed`)
- **Duplicate `event_id`s:** `0`
- **UTC `+00:00` Timestamps:** `True` (`12/12`)
- **Run ID & Commit SHA Consistency:** `True` (`12/12` match `session-summary.json`)
- **Leaked Secret Patterns:** `0`

**Status:** Preflight **PASSED**. Ready for user to launch the independent 6-hour official run from a standalone PowerShell terminal.

