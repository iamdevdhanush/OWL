# OWL — Local SonarQube Authentication Troubleshooting & Remediation

**Date:** 2026-12-19  
**Target Instance:** Local SonarQube `26.12.0.136340` (`http://localhost:9000`, `owl-sonarqube-1`, `UP`)

---

## 1. Root Causes Identified (Phase 1)

1. **PowerShell Header Control-Character Error (`Specified value has invalid Control characters`):** Copying/pasting a token with trailing `\r`, `\n`, or whitespace into a raw `.NET HttpClient` `Authorization` header causes `FormatException` / `ArgumentException`.
2. **Token Mixing Between Local SonarQube and SonarCloud:**
   - `apps/runner/integrations/sonarcloud.py` previously fell back to `os.getenv("SONAR_TOKEN")` when `SONARCLOUD_TOKEN` was unset, risking sending a local SonarQube token to `https://sonarcloud.io`.
   - `apps/runner/capability_exec.py` had the same fallback when `sonarcloud_project` was set.
3. **Missing Pre-Flight Token Validation & Scanner Redaction (`apps/runner/integrations/sonarqube.py`):**
   - `run_sonarqube_analysis` did not reject control/whitespace characters in `sonar_token`, did not pre-validate `GET /api/authentication/validate` before launching `sonar-scanner`, and did not redact `sonar_token` from `sonar-scanner` `stderr` on non-zero exit.
4. **No Valid Local `SONAR_TOKEN` Currently Configured in Environment:** `SONAR_TOKEN` is currently unset in the local shell environment, and no valid local User Token has been verified yet (`valid:true` remains `HUMAN_ACTION_REQUIRED`).

---

## 2. Files Inspected & Modified

- **Inspected:** `D:\OWL\.gitignore`, `D:\OWL\.env.example`, `D:\OWL\docker-compose.yml`, `D:\OWL\apps\runner\runner.py`, `D:\OWL\apps\runner\capability_exec.py`, `D:\OWL\apps\runner\integrations\sonarqube.py`, `D:\OWL\apps\runner\integrations\sonarcloud.py`.
- **Created:**
  - `D:\OWL\scripts\diagnose-sonar-auth.ps1` — Secure `Read-Host -AsSecureString` diagnostic script using `.NET HttpClient` (`Bearer`), zero-echo memory handling (`Marshal.ZeroFreeBSTR`), explicit control/whitespace detection without silent stripping, and clear classification of `valid:true`, `valid:false`, `401/403`, connection refused, server unavailable, and malformed header.
- **Modified:**
  - `D:\OWL\apps\runner\integrations\sonarqube.py` — Added `validate_sonar_token_format`, `validate_sonarqube_auth` (pre-flight `/api/authentication/validate`), and `_redact_token` on `sonar-scanner` error output.
  - `D:\OWL\apps\runner\integrations\sonarcloud.py` — Removed `SONAR_TOKEN` fallback so `SonarCloudClient` reads only `SONARCLOUD_TOKEN`.
  - `D:\OWL\apps\runner\capability_exec.py` — Separated `SONARCLOUD_TOKEN` (SonarCloud) from `SONAR_TOKEN` (local SonarQube).

---

## 3. Authentication & Integration Test Results

Executed live against `http://localhost:9000` (`owl-sonarqube-1`, `26.12.0.136340`, `UP`):

| Check | Result | Observed Output |
| :--- | :--- | :--- |
| Server Status (`GET /api/system/status`) | **PASS** | `{'id': '147B411E-AaKIpxnMmpJzO1GPxzIJ', 'version': '26.12.0.136340', 'status': 'UP'}` |
| Missing Token (`""`) | **PASS (Fail-Closed)** | `(False, 'SONAR_TOKEN is not configured.')` |
| Control/Whitespace Token (`squ_test\r\n`) | **PASS (Fail-Closed)** | `(False, 'SONAR_TOKEN contains invalid control/whitespace character at position 8.')` |
| Invalid Token (`squ_invalid_test_token`) | **PASS (Fail-Closed)** | `(False, 'SonarQube rejected token (valid=false).')` |
| Server Downtime (`http://127.0.0.1:59999`) | **PASS (Fail-Closed)** | `(False, 'SonarQube server unreachable: ConnectError')` |
| Valid User Token (`valid:true`) & Project Issues | **HUMAN_ACTION_REQUIRED** | Awaiting user-generated local SonarQube User Token via `diagnose-sonar-auth.ps1` |

---

## 4. Security Audit (Phase 6)

- Zero hardcoded tokens in source files or scripts.
- Zero `Authorization` headers or tokens printed in logs or `sonar-scanner` error messages (`_redact_token` applied).
- `.env` and `.env.local` are listed in `D:\OWL\.gitignore`; `D:\OWL\.env.example` contains placeholders only (`SONAR_HOST_URL=http://localhost:9000`, `SONAR_TOKEN=`).

---

## 5. Manual Steps for User (Phase 3)

1. Open `http://localhost:9000` in your browser and log in to your **local** SonarQube account.
2. Go to **My Account -> Security -> Tokens**.
3. **Revoke** any previously exposed token.
4. Generate a new **User Token** (`squ_...`) on `http://localhost:9000` (confirm it is from local SonarQube, not `sonarcloud.io`).
5. Run the diagnostic script in PowerShell and paste the token cleanly when prompted:
   ```powershell
   powershell -ExecutionPolicy Bypass -File D:\OWL\scripts\diagnose-sonar-auth.ps1
   ```
6. Once `[PASS] Successful authentication (valid: true).` is shown, set `$env:SONAR_TOKEN` in your local PowerShell session (never commit it) before starting `runner.py`.

