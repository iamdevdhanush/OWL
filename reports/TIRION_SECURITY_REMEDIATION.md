# Tirion Security Boundary Remediation Report

## Architecture & Controls Implemented ([tirion.py](file:///d:/OWL/apps/runner/integrations/tirion.py))
1. **Scoped Environment (`_clean_tirion_env`):** Strips `OWL_SECRET_KEY`, `OWL_ENCRYPTION_KEY`, `OWL_RUNNER_TOKEN`, `OWL_DATABASE_URL`, `GITHUB_TOKEN`, `SONAR_TOKEN`, `SONARCLOUD_TOKEN`, and `AWS_*` from Tirion's subprocess environment.
2. **Untrusted Repository Input Framing (`UNTRUSTED_REPO_PREAMBLE`):** Prepends an explicit security boundary instruction marking `AGENTS.md`, `README.md`, issues, and comments as untrusted data.
3. **Fail-Closed Permission Mode:** Always passes `--prompt-permission-mode fail-on-ask` and `--cd <resolved_repo_path>`.
4. **Post-Execution Path Containment:** `capability_exec.py` validates every modified/added file path with `safe_resolve_path(repo_path, ...)`.
5. **Bounded `503` Capacity Backoff:** Retries at most 2 times (`2s`, `4s`) on `503`/`No capacity available`, then returns `outcome="provider_unavailable"` without marking the task `COMPLETED` or switching providers.
6. **Test Container Isolation (`sandbox.py`):** Untrusted `pytest` execution runs strictly in `owl-sandbox:latest` (`--network=none`, `--cap-drop=ALL`, no Docker socket, all secrets stripped).

## Honest Windows Host Limitation
Because `tirion.exe` requires access to the interactive Windows user's Tirion credential store (`AppData\Local\Programs\tirion` / Windows AppContainer blocks `AC\Tirion`), `tirion.exe` still executes under the interactive Windows user account rather than a separate OS user/VM. Full OS-level filesystem isolation of `tirion.exe` itself requires running the OWL runner under a dedicated low-privilege Windows service account or inside a VM/container with a narrow LLM credential proxy.

