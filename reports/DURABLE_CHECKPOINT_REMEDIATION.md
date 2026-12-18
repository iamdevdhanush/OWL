# Durable Omega Checkpoint Remediation Report

**Defect Fixed:** `apps/runner/omega-runtime/src/index.ts` previously called `store.save(...)` only after `runner.run(...)` finished.

## Implementation
- Added serialized `persistSnapshot(...)` inside `AgentWorkflowRunner`'s `onCheckpoint` callback so every completed superstep is flushed to `FileWorkflowRunStore` (preserving `OMEGA_STORE_KEY` encryption and atomic directory locks) before the next superstep begins.
- Added explicit corrupted-store error handling on `store.get(runId)` so malformed/tampered checkpoint files fail loudly instead of silently restarting.

## Verification (`apps/runner/omega-runtime/test/omega.test.mjs`)
- **Command:** `cd d:\OWL\apps\runner\omega-runtime && npm run build && npm test`
- **Observed Result:** `3 passed, 0 failed`
  1. `Omega AgentWorkflowRunner executes multi-step workflow, passes structured context, handles errors, persists & resumes` — `ok 1`
  2. `Adversarial path traversal, UNC, encoded, symlink, flag, and LLM argument injection are rejected` — `ok 2`
  3. `Hard process kill mid-workflow persists superstep checkpoints, resumes via runner.resume(), and does not repeat completed steps` — `ok 3` (`SIGKILL` mid-`step2`, verified `runs.json` existed on disk, restarted with `resume: true`, verified `step1_count.txt == "1"`, and verified corrupted store throws `Corrupted or unreadable checkpoint store`).

