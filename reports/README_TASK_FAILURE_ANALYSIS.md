# OWL — Failed README Task Root-Cause Analysis

**Date:** 2026-12-21  
**Investigated Jobs in `apps/api/owl.db`:**
- `a6d608ac-a4ad-475b-856a-826fac07a3e3` (`Create a proper readme by investigating the repo`, `BRANCH_MODIFY` → `PARTIALLY_COMPLETED` / `FAILED`)
- `bcfc94fd-0bc6-492a-9ca9-83e51a3ab4af` (`Investigate a repo and create a proper readme bro`, `READ_ONLY` → `PARTIALLY_COMPLETED` / `FAILED`)
- `f1d1e030-4c00-4e52-b604-fa7aef0bec29` (`Improve documentation and write proper README.md file`, `BRANCH_MODIFY` → `PARTIALLY_COMPLETED` / `FAILED`)

---

## 1. Execution Trace Observed (`a6d608ac-a4ad-475b-856a-826fac07a3e3`)

1. **`understand` (`planner`):** `COMPLETED` — ran **before** `investigator` had inspected the repo, returning `"Execution plan validated by Omega coordinator; ready for targeted inspection and verification."`
2. **`investigate` (`investigator`):** `COMPLETED` — scanned 28 files in `packages/a-portfolio` (`Vite + React + TypeScript`), returned 1 finding (`No automated test files discovered`), but did **not** extract `package.json` metadata, scripts, dependencies, or skipped/binary/unreadable counts.
3. **`code_changes` (`coding` via Tirion):** `FAILED` — `tirion.exe` returned exit code `1`:
   `Google rejected request (RESOURCE_EXHAUSTED): Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: gemini-4-hydrogen`.
4. **`run_tests` (`testing` via Docker):** `FAILED` — `pytest -q` returned **`exit_code: 5`** (`0 passed, 0 failed`, meaning *no Python tests collected*), which `capability_exec.py` treated as a test failure (`ok: False`).
5. **`quality_audit` (`auditor` via SonarQube):** `COMPLETED` (`Quality Gate: OK`).
6. **`final_report` (`supervisor`):** `COMPLETED`, and `runner.py` marked the job `PARTIALLY_COMPLETED` / `FAILED: Workflow completed with failing tests.`

---

## 2. Root Causes Identified

1. **False Test Failure on Exit Code 5 (`apps/runner/capability_exec.py`):**
   `testing` unconditionally ran `pytest -q` even on a JS/React repository with no Python tests. `pytest` exit code `5` ("no tests collected") was treated as `ok: False`, causing the entire job to fail even on `READ_ONLY` documentation jobs (`bcfc94fd`).
2. **Inverted Investigation → Planning Order & Shallow Context (`apps/api/app/services/planner.py`, `apps/runner/capability_exec.py`):**
   `planner` ran before `investigator`, and `_investigate_repository()` did not extract project manifests (`package.json`, `pyproject.toml`, `.env.example`, `docker-compose.yml`), skipped/binary/unreadable file counts, or existing `README.md` content for downstream agent handoffs.
3. **Coding/Documentation Failure Not Tracked in `runner.py` & Missing Artifact Verification (`apps/runner/runner.py`, `apps/runner/capability_exec.py`):**
   `omega-runtime`'s `onError` handler allows the workflow to continue after a `coding`/`documentation` failure (`omega_status = "succeeded"`), and `runner.py` only checked `tests_failed` / `sonar_failed`, never `coding_failed` or whether `README.md` was actually written/updated on disk.
4. **External Provider Quota Blocker (`apps/runner/integrations/tirion.py`):**
   Tirion's configured `google:gemini-4-hydrogen` free-tier key hit its 20 req/day quota (`RESOURCE_EXHAUSTED`). When Tirion cannot edit due to `RESOURCE_EXHAUSTED` or unavailability, OWL needs clear `BLOCKED` / `FAILED` reporting — and for `README.md` documentation tasks, if an LLM provider is configured or if Tirion succeeds once quota/provider is available, the artifact must be verified on disk before completion.

---

## 3. Proposed Root-Cause Fix
1. Fix `planner.py` step order (`investigate` → `understand` → `code_changes`/`doc_changes` → `run_tests` → `quality_audit` → `final_report`) and avoid injecting `testing` for pure documentation tasks unless tests exist.
2. Upgrade `capability_exec.py` repository discovery & context management:
   - Bounded, prioritized traversal ignoring `.git`, `node_modules`, `.venv`, `dist`, `.next`, `__pycache__`, `.scannerwork`, binary files, and oversized files (`> 256 KB`), recording `files_inspected`, `files_skipped`, and `files_unreadable` counts & reasons.
   - Extract rich structured `repo_context` (`manifests`, `dependencies`, `scripts`, `env_vars`, `key_files`, `has_tests`, `test_framework`) passed cleanly through Omega's `priorContext`.
   - In `testing`: detect whether tests exist (`pytest` or `package.json` `scripts.test`); handle `pytest` exit code `5` / no tests as `skipped: True` (`NOT_RUN`), never a false test failure!
   - In `documentation` / `coding`: verify file writes on disk (e.g. `README.md` exists and is non-empty when requested), and if Tirion fails with `RESOURCE_EXHAUSTED` / `provider_unavailable`, report `blocked: True` honestly unless a configured fallback provider is available.
3. Fix `runner.py` to track `coding_failed` / `step_failed` so a failed coding/documentation step can NEVER produce a false `COMPLETED` status.
4. Add comprehensive automated tests covering all 13 scenarios in Phase 4, then rerun the README task through OWL!

