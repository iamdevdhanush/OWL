# OWL — Autonomous Development Team

> **"Your development team doesn't clock out."**
>
> Assign the work. OWL takes it from planning to verification.

## 1. Introduction
OWL is an autonomous software engineering team that lets developers delegate repository tasks in natural language. Rather than acting as a multi-agent chat interface, OWL plans structured workflows, selects only the required specialist capabilities, executes real tools and coding changes in an isolated environment, independently verifies results with tests and SonarQube, and records an append-only **Trust Ledger** of evidence.

## 2. Problem Statement
Conventional AI coding assistants behave like synchronous chatbots: they lose context on interruption, lack least-privilege boundaries, cannot run unattended for hours, and often claim completion without independent verification.

## 3. Capabilities
- **Create Overnight Job:** Natural-language task submission with repository selection, permission tier, approval gate toggle, and max runtime budget (`30m`, `2h`, `6h`).
- **Overnight Lifecycle:** `CREATED → INVESTIGATING → PLANNING → AWAITING_APPROVAL → EXECUTING → TESTING → VERIFYING → COMPLETED` (plus `FAILED`, `BLOCKED`, `INTERRUPTED`, `RECOVERING`).
- **Omega Investigation & Coordination:** Inspects code via AST/static/test checks, prioritizes findings, and orchestrates Tirion, Docker, and SonarQube via `@future-agi/omega-core` superstep checkpoints.
- **Trust Ledger & 7-Section Morning Report:** Records every event in an append-only ledger and compiles Job Summary, Investigation, Implementation, Testing, Verification, Failures/Blockers, and Recommendations.
- **Demo Mode:** Clearly labelled sample repository exploration for first-time users and judges.

## 4. Architecture
See [ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) for full details.
- **Web App (`apps/web`):** Next.js, TypeScript, Tailwind CSS.
- **Control Plane (`apps/api`):** Python, FastAPI, SQLAlchemy, PostgreSQL/SQLite, SSE live stream.
- **Execution Runner (`apps/runner`):** Python runner + TypeScript **Omega Runtime** (`@future-agi/omega-core`) + **Tirion CLI** + **SonarScanner** + Docker/subprocess sandbox.

## 5. Technology Stack
- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend:** Python 3.10+, FastAPI, SQLAlchemy 2.0, Pydantic v2, Cryptography (Fernet)
- **Orchestration:** Future AGI Omega (`@future-agi/omega-core`)
- **Coding Execution:** Sonar Tirion CLI (`tirion`)
- **Verification:** `pytest` / project test suites + SonarQube (`sonar-scanner` + Web API)

## 6. Installation
```bash
# 1. Check prerequisites
python scripts/check_prerequisites.py

# 2. Install API dependencies
pip install -e "apps/api[dev]"

# 3. Build Omega TypeScript runtime
cd apps/runner/omega-runtime && npm install && npm run build

# 4. Install Web App dependencies
cd apps/web && npm install
```

## 7. Configuration
Copy `.env.example` to `.env` and configure:
- `OWL_SECRET_KEY` and `OWL_ENCRYPTION_KEY`
- `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `OLLAMA_BASE_URL`
- `SONAR_HOST_URL` and `SONAR_TOKEN`
- `GITHUB_TOKEN` (optional for GitHub PRs)

## 8. GitHub & Repository Integration
Connect local repositories or GitHub repositories via the **Repositories** screen. Repository permissions default to `read_only` and can be set to `branch_modify`, `pr_create`, `merge`, or `deploy`.

## 9. Omega Integration
OWL's `apps/runner/omega-runtime` uses `@future-agi/omega-core` (`tool`, `defineWorkflow`, `inputStep`, `toolStep`, `outputStep`) to compile and execute superstep-checkpointed workflows.

## 10. Tirion Integration
`apps/runner/integrations/tirion.py` invokes `tirion --prompt ... --format result-json --prompt-permission-mode fail-on-ask` inside the isolated repository workspace.

## 11. SonarQube Integration
`apps/runner/integrations/sonarqube.py` runs `sonar-scanner`, reads `.scannerwork/report-task.txt`, polls `/api/ce/task`, and evaluates `/api/qualitygates/project_status`, distinguishing `Scan completed and passed`, `Scan completed and failed`, `Scan incomplete`, `Scan unavailable`, and `Quality gate not evaluated`.

## 12. Example Workflows
- **Fix failing tests:** `packages/sample-repo` contains a deliberate bug in `billing.py` caught by `test_billing.py`.
- **Read-only repository review:** Runs `planner`, `investigator`, and `auditor` without modifying files.

## 13. Security Model
See [THREAT_MODEL.md](docs/security/THREAT_MODEL.md). Includes least-privilege clamping, path traversal prevention, command allowlists, secret encryption/redaction, and Docker isolation without exposing `docker.sock`.

## 14. Recovery Architecture
Every Omega superstep persists a `Checkpoint` row. On restart, `RECOVERING` tasks skip completed steps and resume pending steps idempotently.

## 15. Testing
```bash
cd apps/api && python -m pytest -v
```

## 16. Limitations
- External tools (`tirion`, `sonar-scanner`, Docker daemon, and model provider API keys) must be installed/configured on the runner host for live execution; otherwise OWL honestly reports `BLOCKED` or `Scan unavailable`.
- Six-hour unattended endurance testing requires running the runner against a live model provider and target repository.

## 17. Demo Instructions
1. Start the API: `cd apps/api && uvicorn app.main:app --reload`
2. Start the Web App: `cd apps/web && npm run dev`
3. Open `http://localhost:3000` and click **Explore demo** (or register an account to run real tasks).
