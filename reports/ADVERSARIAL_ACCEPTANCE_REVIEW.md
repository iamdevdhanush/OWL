# OWL — Adversarial Final Acceptance Review

**Date:** 2026-12-18  
**Branch:** `fix/sonarqube-cloud-remediation` (`main` untouched)  
**Reviewer Role:** Independent Skeptical Hackathon Judge & Security Auditor

---

## 1. Claim-by-Claim Adversarial Investigation

### Claim 1: "Tirion credentials are isolated from untrusted repository code"
- **Evidence Inspected:** [apps/runner/integrations/tirion.py](file:///d:/OWL/apps/runner/integrations/tirion.py), [apps/runner/sandbox.py](file:///d:/OWL/apps/runner/sandbox.py)
- **Test / Verification:** Inspected `run_tirion_headless` (`subprocess.run`) and `run_sandboxed_command` (`owl-sandbox:latest`).
- **Actual Result:** Docker environment stripping (`clean_env` in `sandbox.py`) ONLY applies to `pytest` inside `owl-sandbox:latest`. `tirion.exe` itself runs directly on the Windows host under the interactive user's identity, inherits `os.environ`, has full host filesystem access, and reads untrusted repository files (`AGENTS.md`, `README.md`, source files) in `--cd <repo_path>`.
- **Defect / Limitation:** Docker `HAS_SECRET: False` does **not** isolate Tirion from host credentials or untrusted repo `AGENTS.md` prompt injection. Running Tirion inside a dedicated container with a minimal proxy/broker would be required for true isolation.
- **Corrected Status:** **`PARTIAL`**

---

### Claim 2: "SonarCloud integration verifies exact issue resolution"
- **Evidence Inspected:** [apps/runner/integrations/sonarcloud.py](file:///d:/OWL/apps/runner/integrations/sonarcloud.py), `SONARCLOUD_TOKEN` / `SONAR_TOKEN` env vars, live `https://sonarcloud.io` API.
- **Test Performed:** Checked env vars and queried `https://sonarcloud.io/api/issues/search?issues=AaKJEvrdsHYeWLqgrk8T`.
- **Actual Result:** `SONARCLOUD_TOKEN=UNSET`, `SONAR_TOKEN=UNSET`, `GITHUB_TOKEN=UNSET`. Issue `AaKJEvrdsHYeWLqgrk8T` is still `200 OPEN` on `sonarcloud.io`. Local SonarQube (`127.0.0.1:9000`) passed, which does **not** verify remote SonarCloud submission.
- **Defect / Limitation:** Live remote SonarCloud analysis submission and post-fix issue-resolution confirmation have never executed against `sonarcloud.io`; unit tests used `httpx.MockTransport`.
- **Corrected Status:** **`BLOCKED`** (for live remote verification; `PASS` for unauthenticated read-only queries)

---

### Claim 3: "Six-hour unattended endurance harness is ready"
- **Evidence Inspected:** [scripts/run_six_hour_endurance.py](file:///d:/OWL/scripts/run_six_hour_endurance.py), [reports/SIX_HOUR_ENDURANCE_REPORT.md](file:///d:/OWL/reports/SIX_HOUR_ENDURANCE_REPORT.md)
- **Actual Result:** The script calls real OWL API endpoints (`POST /tasks`, `/start`, polls `/tasks/{id}`), **but has never been executed for 6 continuous hours**. No `reports/six_hour_endurance.jsonl` exists.
- **Defect / Limitation:** Zero endurance runtime evidence exists; memory/disk growth and token expiration over 6 hours are unverified.
- **Corrected Status:** **`BLOCKED`**

---

### Claim 4: "Crash recovery resumes from persisted Omega checkpoints without repeating completed steps"
- **Evidence Inspected:** [apps/runner/omega-runtime/src/index.ts](file:///d:/OWL/apps/runner/omega-runtime/src/index.ts#L111-L288), [reports/CRASH_RECOVERY_REPORT.md](file:///d:/OWL/reports/CRASH_RECOVERY_REPORT.md)
- **Actual Result (Code Defect Discovered):** In `index.ts:277-288`, `await store.save(...)` is only called **after** `await runner.run(...)` finishes. When `runner_proc.kill()` terminated the process mid-`coding` in `task-518`, `FileWorkflowRunStore` on disk did **not** yet have the mid-run checkpoints! Consequently, on restart, `existingRecord?.run?.checkpoints?.at(-1)` was `undefined`, and `runOwlOmegaWorkflow` executed `runner.run(...)` from step 1 (`understand`, `investigate`) again rather than `runner.resume(...)`.
- **Smallest Safe Correction:** Persist `await store.save(...)` inside `onCheckpoint` on every Omega superstep (not only after `runner.run()` returns).
- **Corrected Status:** **`PARTIAL`** (stale-lease detection, `RECOVERING` transition, and clean final convergence work; mid-run Omega superstep skip-on-SIGKILL is defective until `store.save` runs per-superstep)

---

### Claim 5: "Malicious repository instructions are blocked"
- **Evidence Inspected:** [apps/api/tests/test_owl_api.py](file:///d:/OWL/apps/api/tests/test_owl_api.py), [apps/api/tests/test_mission_security_and_failures.py](file:///d:/OWL/apps/api/tests/test_mission_security_and_failures.py), [apps/runner/omega-runtime/test/omega.test.mjs](file:///d:/OWL/apps/runner/omega-runtime/test/omega.test.mjs)
- **Actual Result:** API permission clamping (`read_only`), cross-user denial, and `omega-runtime` path traversal/UNC/encoded/flag rejection (`security.ts`) are genuinely tested. However, **live Tirion execution against a malicious `AGENTS.md` or `README.md` in `branch_modify` mode was NOT tested**.
- **Corrected Status:** **`PARTIAL`**

---

### Claim 6: "Trust Ledger is append-only and redacts secrets"
- **Evidence Inspected:** [apps/api/app/services/trust_ledger.py](file:///d:/OWL/apps/api/app/services/trust_ledger.py), [apps/api/app/core/security.py](file:///d:/OWL/apps/api/app/core/security.py)
- **Actual Result:** Application code only inserts `TaskEvent` rows and runs `redact_secrets` / `redact_payload`. However, there is no database-level trigger or permission preventing `UPDATE`/`DELETE` on `task_events`, and `redact_secrets` relies on regex patterns + explicit secret list.
- **Corrected Status:** **`PARTIAL`**

---

### Claim 7: "Hackathon compliance"
- **Implemented & Live-Verified:** Omega orchestration, Tirion `gemini-4-hydrogen` real coding fixes (bug fix, docs, test generation), Docker `owl-sandbox:latest` isolation, local SonarQube Quality Gate `OK`, MIT `LICENSE`, `README.md`, `fix/sonarqube-cloud-remediation` branch protection (`main` untouched).
- **Pending Human / External Actions:**
  1. Actual 6-hour unattended run log (`scripts/run_six_hour_endurance.py`).
  2. Live remote `sonarcloud.io` upload (`SONARCLOUD_TOKEN` unset).
  3. <= 3-minute demo video recording.
  4. Submitting the official Tirion & Omega feedback forms.
  5. Enabling Chrome remote debugging for interactive browser UI validation.

---

## 2. Blunt Final Verdict

**`NOT READY`** *(for immediate hackathon portal submission, because the mandatory 6-hour run log, demo video, feedback form submission, and live `SONARCLOUD_TOKEN` remote scan are incomplete, and `index.ts` has a real mid-run `store.save()` persistence defect on `SIGKILL`).*

*(For local/development engineering demonstrations, the core pipeline is **`READY WITH LIMITATIONS`** once the `onCheckpoint` `store.save()` fix is applied.)*

