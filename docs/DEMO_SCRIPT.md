# OWL — Three-Minute Hackathon Demo Script

**Total Runtime:** <= 3:00 (live or recorded; clearly label any pre-recorded 6-hour/endurance clip as recorded evidence).

- **0:00–0:20 — The Problem:** Show `iamdevdhanush_OWL` on SonarCloud (`1` open `BLOCKER` issue `AaKJEvrdsHYeWLqgrk8T`) and explain why developers shouldn't spend mornings triaging & fixing routine technical debt.
- **0:20–0:45 — SonarCloud Discovery:** Run `SonarCloudClient` + `select_best_issue` showing real retrieval of `AaKJEvrdsHYeWLqgrk8T` (`python:S3516` at `apps/runner/capability_exec.py:21`) and why security/architectural issues are escalated while safe issues are selected.
- **0:45–1:10 — Omega Orchestration:** Submit a task in OWL (`http://localhost:3000` or API) and show Omega `AgentWorkflowRunner` compiling the 9-node workflow graph and persisting checkpoints to `FileWorkflowRunStore`.
- **1:10–1:25 — Human Approval Gate:** Show OWL pausing at `WAITING_FOR_APPROVAL` (`waitStep`) and the developer clicking **Approve** (no unapproved code edits).
- **1:25–1:50 — Tirion Execution & Git Diff:** Show Tirion (`gemini-4-hydrogen`) inspecting the repo and applying a minimal fix on an isolated `owl/task-<id>` branch, with the captured Git diff.
- **1:50–2:10 — Docker Sandbox Verification:** Show `owl-sandbox:latest` (`--network=none`, `--cap-drop=ALL`, stripped env) running `pytest -q` (`exit code 0`).
- **2:10–2:30 — Fresh SonarQube Verification:** Show `sonarsource/sonar-scanner-cli` completing CE task and verifying Quality Gate `OK` + `is_issue_resolved()`.
- **2:30–2:45 — Crash Recovery Evidence:** Show the real `runner_proc.kill()` -> `RECOVERING` -> `COMPLETED` / `VERIFIED` trace (`reports/CRASH_RECOVERY_REPORT.md`).
- **2:45–3:00 — Trust Ledger & Morning Report:** Show the append-only Trust Ledger events and downloadable Markdown Morning Report.

