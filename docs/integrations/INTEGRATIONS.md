# Mandatory Technology Integration Report

## 1. Omega (Future AGI) — Agent Orchestration
- **Official Docs:** https://docs.futureagi.com/docs/omega/get-started/start
- **Verified Packages:** `@future-agi/omega-core` (TypeScript/Node.js) and `omega-client` (Python).
- **Capabilities Used:** `tool()`, `defineWorkflow()`, `inputStep()`, `agentStep()`, `toolStep()`, `waitStep()`, `outputStep()`, superstep checkpoints.
- **Integration Pattern:** `apps/runner/omega-runtime` runs a Node.js/TypeScript Omega worker using `@future-agi/omega-core`. The Python runner dispatches structured workflow specs and receives superstep events & checkpoints.

## 2. Tirion (by Sonar) — Coding Execution
- **Official Docs:** https://www.tirioncode.com/docs/
- **Verified CLI Interface:**
  - Headless execution: `tirion --prompt "<task>" --format result-json` or `--format jsonl`
  - Safety flags: `--prompt-permission-mode fail-on-ask`, `--timeout <sec>`, `--mode ask` (read-only), `--cd <repo_path>`
- **Integration Pattern:** Coding Agent and Documentation Agent invoke `tirion` inside the isolated repository workspace, capturing `jsonl` events into `TaskEvent` and `result-json` metrics into `ToolExecution`.

## 3. SonarQube — Independent Verification
- **Official Docs:** https://docs.sonarsource.com/
- **Verified Workflow:**
  1. Run `sonar-scanner` in the target repo, producing `.scannerwork/report-task.txt` (`ceTaskId`).
  2. Poll `GET /api/ce/task?id=<ceTaskId>` with `Authorization: Bearer <token>`.
  3. Query `GET /api/qualitygates/project_status?analysisId=<analysisId>` and `GET /api/issues/search?componentKeys=<key>`.
- **Status Mapping:** Explicitly distinguishes `PASSED`, `FAILED`, `INCOMPLETE`, `UNAVAILABLE`, and `NOT_EVALUATED`.

