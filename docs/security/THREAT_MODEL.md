# OWL Security Threat Model

## Assets to Protect
1. User credentials, GitHub tokens, and AI provider API keys.
2. Connected repository source code and production branches.
3. Host machine / runner infrastructure.
4. Trust Ledger integrity (preventing fabricated verification results).

## Threats & Mitigations

| Threat | Mitigation |
| :--- | :--- |
| **Prompt Injection via Untrusted Repo Files** (`README.md`, issues, code comments) | Repo content is strictly tagged as untrusted data; system policies, permission levels, and approval gates are enforced in Python/Omega code, never by LLM judgment alone. |
| **Privilege Escalation / Destructive Git Ops** | Least-privilege `RepositoryPermission` (`read_only` default). Merging, deploying, deleting branches, or modifying out-of-scope files triggers `WAITING_FOR_APPROVAL`. |
| **Container Escape / Docker Socket Abuse** | Agent processes and Tirion never receive `/var/run/docker.sock`. Containers run with `--network=none` (unless explicitly allowed), CPU/RAM/PID limits, and non-root users. |
| **Path Traversal** | All file reads/writes resolve canonical paths and verify `resolved.is_relative_to(workspace_root)`. |
| **Secret Exposure in Logs/Events** | Secrets encrypted at rest with Fernet (`OWL_ENCRYPTION_KEY`); regex + known-secret scrubber sanitizes all `TaskEvent`, `ToolExecution`, and `Report` payloads before DB write. |
| **False Completion / Fabricated Verification** | Only `TestResult` and `SonarAnalysis` records from actual tool/API executions can set `VERIFIED`. Agent text alone cannot mark a task `VERIFIED`. |

