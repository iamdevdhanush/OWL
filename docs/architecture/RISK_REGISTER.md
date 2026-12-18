# OWL Risk Register

| ID | Risk | Impact | Likelihood | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R1 | Omega TypeScript/Python bridge latency or schema drift | High | Medium | Pin `@future-agi/omega-core` version, validate JSON schemas with Pydantic + Zod, test vertical slice early. |
| R2 | Tirion CLI not installed or missing model API key on runner | High | Medium | Runner diagnostics check `tirion --version` and provider key at startup; surface actionable `BLOCKED` status rather than faking edits. |
| R3 | SonarQube server unreachable in local/offline environments | Medium | High | Distinguish `Scan unavailable` from `Scan failed`; provide local Docker Compose SonarQube service in `docker-compose.yml`. |
| R4 | Long-running (6h+) task interrupted by OOM, network drop, or restart | High | Medium | Persist superstep checkpoints after every step; use idempotency keys; test with pull-the-plug chaos tests. |
| R5 | Docker daemon unavailable on Windows dev environments | Medium | Medium | Support Docker sandbox as primary isolation + clearly flagged restricted subprocess sandbox for local dev when Docker daemon is stopped. |

