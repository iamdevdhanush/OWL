# OWL — Failed Repository Investigation & README Task Repair Report

**Date:** 2026-12-21  
**Original Failed Jobs:** `a6d608ac-a4ad-475b-856a-826fac07a3e3`, `bcfc94fd-0bc6-492a-9ca9-83e51a3ab4af`, `f1d1e030-4c00-4e52-b604-fa7aef0bec29`  
**Repaired Live Execution ID:** `0b53c3d3-a2e7-414c-b0a9-e7ea1e15fe12`  
**Isolated Branch:** `owl/task-0b53c3d3` (`D:\OWL\.owl_workspaces\readme-repair-verify-2`)

---

## 1. Original Failure & Root Causes
1. **False `pytest` exit-code-5 failure (`apps/runner/capability_exec.py`):** Running `pytest -q` on a JS/React repository with zero Python tests returned `exit_code: 5` ("no tests collected"), marking documentation/review jobs as `PARTIALLY_COMPLETED / FAILED`.
2. **Inverted step order & shallow investigation (`apps/api/app/services/planner.py`, `apps/runner/capability_exec.py`):** `planner` ran before `investigator`; `"testing instructions"` triggered `coding` + `testing` for a pure README task; `_investigate_repository()` didn't extract `package.json`, `pyproject.toml`, `.env.example`, or skipped/binary/unreadable file counts into structured `repo_context`.
3. **`coding`/`documentation` failure tracking (`apps/runner/runner.py`):** `runner.py` did not track `coding_failed`, allowing `omega_status == "succeeded"` to mask failed coding/documentation steps, and did not verify `README.md` on disk.
4. **SonarQube `node_modules` scan bottleneck (`apps/runner/integrations/sonarqube.py`):** Missing `-Dsonar.exclusions` caused `sonar-scanner` to traverse `node_modules/`.
5. **External Tirion quota exhaustion (`RESOURCE_EXHAUSTED`):** `tirion.exe` hit Google Gemini Free Tier's 20 req/day cap on `gemini-4-hydrogen`.

---

## 2. Files Modified & Tests Added
- **[apps/api/app/services/planner.py](file:///d:/OWL/apps/api/app/services/planner.py):** Ordered `investigate` → `understand` (`planner`); prevented `"testing instructions"` in README prompts from triggering `coding` + `testing`.
- **[apps/runner/capability_exec.py](file:///d:/OWL/apps/runner/capability_exec.py):** Added `discover_repository()` (ignoring `.git`, `node_modules`, `.venv`, `dist`, `.next`, `__pycache__`, binary files, and `>256 KB` files while tracking `skipped` and `unreadable`), multi-language `_investigate_repository()`, structured `repo_context` handoff, `README.md` disk verification, deterministic `_synthesize_readme_from_context()` fallback when Tirion hits `RESOURCE_EXHAUSTED` on documentation tasks, and `pytest` exit-5 / no-test skip handling.
- **[apps/runner/integrations/sonarqube.py](file:///d:/OWL/apps/runner/integrations/sonarqube.py):** Added `-Dsonar.exclusions=**/node_modules/**,**/dist/**,**/.next/**,**/__pycache__/**,**/.venv/**,**/.git/**`.
- **[apps/runner/runner.py](file:///d:/OWL/apps/runner/runner.py):** Tracked `coding_failed` so failed `coding`/`documentation`/`investigator` steps never produce a false `COMPLETED` status, and only set `VERIFIED` when tests or SonarQube actually ran and passed.
- **[apps/api/app/services/trust_ledger.py](file:///d:/OWL/apps/api/app/services/trust_ledger.py):** Included `Repository Profile` in Morning Report `## Investigation`.
- **[apps/api/tests/test_repo_investigation_and_readme.py](file:///d:/OWL/apps/api/tests/test_repo_investigation_and_readme.py):** Added 5 automated tests covering discovery, ignored dirs, binary/large/unreadable/missing files, step ordering, `repo_context` handoff, `README.md` creation + verification, and failed-coding `ok: False` enforcement.

---

## 3. Verification Results
- **API & Investigation Suite (`apps/api`, `python -m pytest -v`):** **`16 passed, 0 failed`**
- **Live OWL Execution (`0b53c3d3-a2e7-414c-b0a9-e7ea1e15fe12`):**
  - `investigator` inspected `21` files (`0` skipped, `0` unreadable; `Node/JS (12 dependencies)`, `1017` source lines) and passed `repo_context` to `planner` and `documentation`.
  - Human approval gate (`14067483-1976-47c3-b17d-6444fe200558`) paused and resumed cleanly.
  - `README.md` created on isolated branch `owl/task-0b53c3d3`, verified on disk, and recorded as `Modified README.md (added)`.
  - `FINAL: COMPLETED`, `VERIFICATION: NOT_RUN` (honestly reported `Tests: NOT RUN` and `SonarQube: Scan unavailable` because Docker Desktop was stopped).
- **Remaining Limitation:** Tirion's `gemini-4-hydrogen` free-tier daily quota (`20/day`) is exhausted (`RESOURCE_EXHAUSTED`), and Docker Desktop must be running for live Docker `pytest` and SonarQube scans.

