# OWL — Repository Cleanup Plan & Audit

**Date:** 2026-12-21  
**Branch:** `owl/task-acb16b45`  
**Policy:** Only items classified `SAFE_TO_DELETE` are removed. Ambiguous, user-owned, or core OWL components are classified `NEEDS_REVIEW` or `MUST_PRESERVE`.

---

## Cleanup Classification Table

| File or directory | Reason | References checked | Decision |
| :--- | :--- | :--- | :--- |
| `debug.log` | Untracked temporary runtime debug log (`6,266` bytes) | Not imported or referenced in `apps/` or `scripts/` | **SAFE_TO_DELETE** |
| `.owl_workspaces/e2e-overnight-test` | Temporary isolated test clone created during Phase G E2E run | Not referenced in source code | **SAFE_TO_DELETE** |
| `.owl_workspaces/e2e-overnight-test-2` | Temporary isolated test clone created during Phase G E2E run | Not referenced in source code | **SAFE_TO_DELETE** |
| `.owl_workspaces/e2e-overnight-test-3` | Temporary isolated test clone created during Phase G E2E run | Not referenced in source code | **SAFE_TO_DELETE** |
| `runs/preflight/` | Temporary preflight smoke-test output (keep out of Git via `.gitignore`) | Used only for preflight verification | **NEEDS_REVIEW** (gitignore) |
| `apps/runner/omega-runtime/.omega_runs/*.json*` | Ephemeral Omega checkpoint files generated per local test run | Referenced at runtime; 2 files already tracked | **NEEDS_REVIEW** (gitignore untracked) |
| `packages/a-portfolio/` | Separate Vite/React portfolio project in `packages/` | Not referenced by `apps/api`, `apps/runner`, or `apps/web` | **NEEDS_REVIEW** (preserve user files) |
| `marketing/` | Launch film production workspace & `exports/owl_launch_master.mp4` | Referenced in launch/demo audit | **MUST_PRESERVE** |
| `.env` | Local user environment & SonarQube configuration | Loaded by API/Runner/Scripts | **MUST_PRESERVE** |
| `apps/api/owl.db`, `apps/api/test_mission.db` | Local SQLite databases with task & Trust Ledger records | Used by FastAPI & tests | **MUST_PRESERVE** |
| `apps/api/`, `apps/runner/`, `apps/web/` | Core OWL control plane, Omega/Tirion/Docker/SonarQube runner, and Next.js frontend | Core product | **MUST_PRESERVE** |
| `packages/sample-repo/` | Controlled sample repo with intentional `billing.py` bug for tests/demos | Referenced by `README.md` & E2E tests | **MUST_PRESERVE** |
| `scripts/` | `check_prerequisites.py`, `run_six_hour_endurance.py`, `launch_six_hour_endurance.ps1`, `diagnose-sonar-auth.ps1` | Core operational tooling | **MUST_PRESERVE** |
| `LICENSE`, `README.md`, `.env.example`, `sonar-project.properties`, `docker-compose.yml` | Hackathon & repository configuration | Core submission deliverables | **MUST_PRESERVE** |

