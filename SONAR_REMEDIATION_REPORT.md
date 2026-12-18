# OWL — SonarQube Cloud Finding Remediation Report

**Date:** 2026-12-18  
**Branch:** `fix/sonarqube-cloud-remediation` (`main` untouched and protected)  
**SonarQube Cloud Project:** `iamdevdhanush_OWL`

---

## 1. Remediated Findings

### Finding 1 (HIGH PRIORITY) — Path Traversal in `omega-runtime`
- **Original Finding:** `apps/runner/omega-runtime/src/index.ts:294` — Path Traversal via faulty LLM-supplied / CLI arguments.
- **Root Cause:** `process.argv[2]` (`inputPath`), `payload.capability_executor`, `payload.store_path`, and `payload.repo_path` were passed directly to `readFileSync`, `spawn`, `mkdirSync`, and `FileWorkflowRunStore` without canonicalization, symlink resolution, or workspace containment checks.
- **Files Modified:**
  - Created [apps/runner/omega-runtime/src/security.ts](file:///d:/OWL/apps/runner/omega-runtime/src/security.ts)
  - Updated [apps/runner/omega-runtime/src/index.ts](file:///d:/OWL/apps/runner/omega-runtime/src/index.ts)
  - Updated [apps/runner/omega-runtime/test/omega.test.mjs](file:///d:/OWL/apps/runner/omega-runtime/test/omega.test.mjs)
- **Exact Remediation:**
  - Added `resolveContainedPath`, `validateCliPayloadPath`, `validateCapabilityExecutorPath`, `validateStorePath`, and `validateRepoPath`.
  - Rejects null bytes, CLI flags (`-...`), UNC paths (`\\...`, `//...`), URL-encoded and double-encoded traversal (`%2e`, `%2f`, `%5c`, `%25`, `%00`), and `..` segments.
  - Canonicalizes paths with `path.resolve` + `realpathSync` (including symlink target verification) and enforces strict relative containment inside allowed root directories.
  - Enforces an explicit Python binary allowlist (`python`, `python3`, `python.exe`) with `shell: false`.

### Finding 2 — Missing Dependency Lock Files
- **Original Finding:** `apps/api/pyproject.toml` and `apps/runner/pyproject.toml` lacked lock files for reproducible installs.
- **Root Cause:** Dependencies were specified only in `pyproject.toml` without a committed lock file.
- **Files Added:**
  - [apps/api/uv.lock](file:///d:/OWL/apps/api/uv.lock) (`61` resolved packages)
  - [apps/runner/uv.lock](file:///d:/OWL/apps/runner/uv.lock) (`9` resolved packages)
- **Exact Remediation:** Generated `uv.lock` via `uv lock` and verified reproducibility via `uv lock --check` without blindly upgrading or pinning versions.

### Finding 3 — Unhandled Promises
- **Original Finding:** `apps/runner/omega-runtime/src/index.ts:311` and `apps/web/src/app/page.tsx:69, 74, 83, 106`.
- **Root Cause:** Top-level `main()` in `index.ts` and async helpers (`loadHealth`, `refreshAll`, `streamEvents`, `openTask`) in `page.tsx` were invoked without `.catch()` or `await`.
- **Files Modified:**
  - [apps/runner/omega-runtime/src/index.ts](file:///d:/OWL/apps/runner/omega-runtime/src/index.ts) (`main().catch(...)` emits `omega_error` and exits `1`)
  - [apps/web/src/app/page.tsx](file:///d:/OWL/apps/web/src/app/page.tsx) (added `.catch(...)` error handling to `loadHealth()`, `refreshAll()`, and `streamEvents()`, and `await openTask(...)`).

### Finding 4 — Form Label Accessibility
- **Original Finding:** `apps/web/src/app/page.tsx:364, 376, 387, 826, 830, 834` — `<label>` elements were not programmatically associated with their inputs.
- **Root Cause:** Missing `htmlFor` / `id` attributes on auth and repository forms.
- **Files Modified:**
  - [apps/web/src/app/page.tsx](file:///d:/OWL/apps/web/src/app/page.tsx) (added unique `htmlFor`/`id` pairs: `auth-name`, `auth-email`, `auth-password`, `repo-name`, `repo-local-path`, `repo-permission`).

---

## 2. Validation Results

| Check | Command | Result |
| :--- | :--- | :--- |
| **Omega Build & Adversarial Tests** | `cd d:\OWL\apps\runner\omega-runtime && npm run build && npm test` | **PASS** (`2 passed, 0 failed` — covers `../`, absolute paths, Windows drives, UNC, encoded traversal, symlinks, CLI flags, malicious LLM args) |
| **Python API & Security Tests** | `cd d:\OWL\apps\api && python -m pytest -v` | **PASS** (`5 passed, 0 failed`) |
| **Dependency Lock Check** | `uv lock --check` (`apps/api` & `apps/runner`) | **PASS** (`61` & `9` packages verified) |
| **Next.js TypeScript & Production Build** | `cd d:\OWL\apps\web && npm run build` | **PASS** (`exit code 0`) |
| **Docker-Isolated Regression Test** | `run_sandboxed_command(sample-repo, ['pytest', '-q'])` | **EXECUTED** (`EXIT: 1`, `PASSED: 3`, `FAILED: 1` — matches expected baseline failing test in `packages/sample-repo`) |
| **Local SonarQube Verification Scan** | `sonarsource/sonar-scanner-cli` on `apps/runner/omega-runtime/src,apps/web/src,apps/api/app` | **PASS** (`SCAN_EXIT: 0`, `LOCAL_SONAR_QG: OK`, `ISSUES_TOTAL: 0`) |

---

## 3. SonarQube Cloud Status
- **Current Public Quality Gate (`iamdevdhanush_OWL` on `sonarcloud.io`):** `OK`
- **Fresh SonarQube Cloud Push:** **BLOCKED** (`SONARCLOUD_TOKEN` / `SONAR_TOKEN` for `sonarcloud.io` is not configured in this environment, so a new remote SonarCloud analysis could not be triggered from here; pushing branch `fix/sonarqube-cloud-remediation` to GitHub will trigger SonarCloud CI analysis).

