# OWL — Environment Activation Report

**Date:** 2026-12-18  
**Workspace:** `d:\OWL`

This report documents the exact environment activation steps executed, verified tool versions, observed outputs, and remaining blockers. No credentials were exposed and no results were fabricated.

---

## 1. Dependency & Service Availability Summary

| Component | Status | Exact Version / Detail |
| :--- | :--- | :--- |
| **Python / Node / Git** | **VERIFIED & OPERATIONAL** | Python `3.10.6`, Node `v22.23.2`, `npm 10.9.8`, `git 2.52.0` |
| **Omega Runtime (`@future-agi/omega-core`)** | **VERIFIED & OPERATIONAL** | Built & verified (`apps/runner/omega-runtime/dist/index.js`) |
| **Docker Desktop / Engine** | **VERIFIED & OPERATIONAL** | Docker `29.5.3`, `com.docker.service` running; isolated container execution verified |
| **SonarQube & Scanner** | **VERIFIED & OPERATIONAL** | SonarQube `26.12.0.136340` (`UP` at `http://127.0.0.1:9000`) + `sonarsource/sonar-scanner-cli` Docker scan verified (`QUALITY_GATE: OK`) |
| **PostgreSQL (`owl-postgres-1`)** | **VERIFIED & OPERATIONAL** | Running via `docker compose` (`postgres:16-alpine`) |
| **Tirion CLI** | **INSTALLED / AUTH BLOCKED** | `tirion 0.5.0.983+a793bae22837` installed at `C:\Users\Admin\AppData\Local\Programs\tirion\tirion.exe`; blocked on missing model provider credentials (`tirion auth set <provider>`) |

---

## 2. Step 1 — Docker Isolation Verification

### Commands Executed
```powershell
docker desktop start
Start-Service com.docker.service
docker run --rm --memory=512m --cpus=1.0 --pids-limit=128 --cap-drop=ALL --security-opt=no-new-privileges --network=none -v D:\OWL\packages\sample-repo:/workspace -w /workspace python:3.10-slim python -c "import os, socket; print('FILES:', sorted(os.listdir('.'))); s=socket.socket(); s.settimeout(1); print('NET_BLOCKED:', s.connect_ex(('1.1.1.1', 80)) != 0); print('NO_DOCKER_SOCK:', not os.path.exists('/var/run/docker.sock'))"
```

### Observed Evidence
- `FILES: ['.pytest_cache', 'README.md', '__pycache__', 'billing.py', 'test_billing.py']`
- `NET_BLOCKED: True`
- `NO_DOCKER_SOCK: True`
- `apps/runner/sandbox.py` (`run_sandboxed_command`) executed against `packages/sample-repo`: `SANDBOX_EXIT: 0 OUT: 190`.

---

## 3. Step 2 — Tirion CLI Installation & Execution

### Installation Command
```powershell
$installer = (iwr -UseBasicParsing -ErrorAction Stop 'https://raw.githubusercontent.com/tirioncode/tirion/main/install.ps1').Content
& ([scriptblock]::Create([string] $installer))
```

### Observed Output
- `* Installed Tirion 0.5.0.983`
- `tirion --version` → `tirion 0.5.0.983+a793bae22837`
- Headless execution (`--cd D:\OWL\packages\sample-repo --mode ask --format result-json --prompt-permission-mode fail-on-ask`):
  `{"schema_version":1,"outcome":{"status":"failed"},"exit_code":1,"exit_classification":"failure",...,"error":"Choose primary credentials in this Provider profile's Authentication settings"}`
  (`error: no provider is configured — next: store a key with tirion auth set <provider>`).

---

## 4. Step 3 — SonarQube Live Scan & Quality Gate Verification

### Startup & Scan Commands
```powershell
docker compose -f d:\OWL\docker-compose.yml up -d
# Verified http://127.0.0.1:9000/api/system/status -> {'id': '147B411E-AaKIpxnMmpJzO1GPxzIJ', 'version': '26.12.0.136340', 'status': 'UP'}
docker run --rm --add-host=host.docker.internal:host-gateway -v D:\OWL\packages\sample-repo:/usr/src sonarsource/sonar-scanner-cli -Dsonar.projectKey=sample-repo -Dsonar.sources=. -Dsonar.host.url=http://host.docker.internal:9000 -Dsonar.token=<TOKEN>
```

### Observed Evidence
- `PROJECT_CREATE: 200`
- `SCANNER_EXIT: 0`
- `CE_TASKS: [('7535ef47-641b-466b-a1c6-bd2fc4d4e75f', 'SUCCESS', '7edc149c-6245-4b33-b1c9-5eb6115c86f2')]`
- `QUALITY_GATE: OK` (`ISSUES_TOTAL: 0`)

---

## 5. Remaining Blocker for Full Live Coding Execution
Only **one** external credential blocker remains before running a full live `Tirion -> Docker -> SonarQube` coding workflow:
- Configure a model provider key in Tirion:
  ```powershell
  $env:PATH += ";C:\Users\Admin\AppData\Local\Programs\tirion"
  tirion auth set openai   # or anthropic / ollama
  ```
