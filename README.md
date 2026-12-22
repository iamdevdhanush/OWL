# OWL — Overnight Autonomous Software Engineering Agent

> **Give OWL the night. Get the work by morning.**
>
> *Your development team doesn't clock out.*

OWL is an autonomous software engineering platform that lets developers delegate repository tasks before stepping away, runs structured multi-step engineering workflows on isolated Git branches, verifies changes with automated tests and SonarQube, recovers safely from interruptions, and delivers an evidence-backed **Morning Report**.

---

## Table of Contents

1. [What OWL Does](#1-what-owl-does)
2. [Architecture & Repository Layout](#2-architecture--repository-layout)
3. [Technology Stack](#3-technology-stack)
4. [Prerequisites](#4-prerequisites)
5. [Installation](#5-installation)
6. [Configuration & Provider Auth](#6-configuration--provider-auth)
7. [Running OWL Locally](#7-running-owl-locally)
8. [How to Use OWL (Step-by-Step)](#8-how-to-use-owl-step-by-step)
9. [Demo Mode (Nexus Commerce)](#9-demo-mode-nexus-commerce)
10. [Security, Git Isolation & Crash Recovery](#10-security-git-isolation--crash-recovery)
11. [Testing & Checks](#11-testing--checks)
12. [Known Limitations](#12-known-limitations)

---

## 1. What OWL Does

Conventional AI coding tools behave like synchronous chat sessions: they lose context on interruption, lack least-privilege boundaries, and often claim success without independent checks.

OWL is built around an unattended engineering lifecycle:

```
CREATED → INVESTIGATING → PLANNING → AWAITING_APPROVAL → EXECUTING → TESTING → VERIFYING → COMPLETED
```

Depending on actual tool outcomes, jobs can also finish honestly as `PARTIALLY_COMPLETED`, `FAILED`, `BLOCKED`, `INTERRUPTED`, or transition through `RECOVERING` after a runner crash.

### Core Capabilities
- **Repository Discovery & Investigation:** Maps repository structure (ignoring `.git`, `node_modules`, build caches, and oversized/binary files), identifies issues, and passes structured `repo_context` to downstream steps.
- **Omega Workflow Orchestration:** Compiles and executes superstep-checkpointed workflows via `@future-agi/omega-core` (`AgentWorkflowRunner` + durable `onCheckpoint` persistence).
- **Tirion Coding Execution:** Runs the `tirion` CLI headlessly (`--format result-json --prompt-permission-mode fail-on-ask`) inside an isolated task branch (`owl/task-<id>`).
- **Human Approval Gate:** Optionally pauses before any code modification (`branch_modify` / `pr_create`) until an operator approves or rejects.
- **Mandatory Sandboxed Testing & Verification:** Runs test suites (e.g. `pytest`) inside Docker isolation (`OWL_SANDBOX_MODE=docker`) and executes `sonar-scanner` against SonarQube / SonarCloud to evaluate the Quality Gate.
- **Trust Ledger & Morning Report:** Records ordered execution events and compiles a downloadable Markdown **Morning Report** covering summary, findings, branch/diffs, tests, SonarQube status, failures/blockers, and recommendations.

### Agents & Handoffs
- **Investigator:** Scans the repository deterministically, filters out generated/binary files, inspects source files, and outputs `repo_context` + prioritized findings.
- **Planner:** Evaluates the user's request and repository permission tier (`read_only`, `branch_modify`, `pr_create`), selects only the required capabilities, and produces the `TaskPlan`.
- **Coding / Documentation (Tirion):** Receives the `repo_context` and prioritized target from Omega/Planner, creates an isolated `owl/task-<id>` Git branch, and applies minimal focused changes via `tirion`.
- **Testing (Docker Sandbox):** Runs the repository test suite (`pytest`) inside an isolated container without `docker.sock` exposure.
- **Auditor (SonarQube / SonarCloud):** Runs `sonar-scanner`, polls `/api/ce/task`, and checks `/api/qualitygates/project_status`.
- **Supervisor:** Compiles the Trust Ledger events, diffs, test results, SonarQube status, and failures/blockers into the **Morning Report**.

### AI Tools Used
- **Tirion CLI (`tirion`):** Headless coding agent used for repository edits and documentation updates.
- **Future AGI Omega (`@future-agi/omega-core`):** Stateful multi-step workflow orchestration and `onCheckpoint` persistence.
- **LLM Providers (via Tirion / OWL):** Google Gemini, OpenAI, Anthropic, Groq, and local Ollama (configurable).
- **Antigravity:** AI coding assistant used during development of the OWL monorepo, tests, and UI.

---

## 2. Architecture & Repository Layout

See [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) for detailed design notes.

```text
OWL/
├── apps/
│   ├── web/                         # Next.js 15 + TypeScript + Tailwind CSS frontend (port 3000)
│   │   ├── src/app/page.tsx         # Main application screens (Overview, Jobs, Live, Verification, Reports, Settings)
│   │   ├── src/components/          # OwlShell (branding/badges) & DemoMissionWorkspace
│   │   └── src/lib/                 # API client, deterministic demo data & artifacts
│   ├── api/                         # FastAPI control plane (port 8000)
│   │   ├── app/api/routes.py        # Auth, repositories, tasks, approvals, SSE stream, runner endpoints
│   │   ├── app/services/planner.py  # Capability selection & execution plan builder
│   │   └── tests/                   # pytest suite (auth, security, recovery, SonarCloud, repo investigation)
│   └── runner/                      # Execution runner + Omega TypeScript runtime
│       ├── runner.py                # Lease-based task polling, heartbeats, Git isolation, event ingestion
│       ├── capability_exec.py       # Investigator, planner, coding/documentation, testing, auditor handlers
│       ├── git_ops.py               # Safe branch creation (owl/task-*) & diff collection
│       ├── sandbox.py               # Docker / subprocess isolation & path containment
│       ├── integrations/            # tirion.py, sonarqube.py, sonarcloud.py
│       └── omega-runtime/           # TypeScript @future-agi/omega-core workflow runner & durable checkpoints
├── packages/
│   ├── sample-repo/                 # Controlled Python sample repository (e.g., billing.py bug + pytest suite)
│   └── a-portfolio/                 # Sample web repository
├── demo/nexus-commerce/artifacts/   # Seeded Nexus Commerce overnight readiness deliverables (8 .md files)
├── docs/                            # Architecture, integrations, and security threat model
├── scripts/                         # Prerequisites check, Sonar auth diagnostics, 6-hour endurance runner
├── docker-compose.yml               # Local PostgreSQL (5432) and SonarQube Community (9000)
└── .env.example                     # Environment configuration template
```

---

## 3. Technology Stack

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS (Obsidian & Burgundy visual system, light/dark themes)
- **Backend Control Plane:** Python 3.10+, FastAPI, SQLAlchemy 2.0, Pydantic v2, SQLite/PostgreSQL, SSE
- **Orchestration Runtime:** Node.js, TypeScript, Future AGI Omega (`@future-agi/omega-core`)
- **Coding Agent CLI:** Tirion (`tirion`)
- **Verification & Sandboxing:** Docker Desktop, `pytest`, SonarQube / SonarCloud (`sonar-scanner`)

---

## 4. Prerequisites

- **Python** 3.10+
- **Node.js** 18+ and `npm`
- **Git**
- **Docker Desktop** (required for `OWL_SANDBOX_MODE=docker` and local SonarQube)
- **Tirion CLI** (`tirion` in `PATH` or `%LOCALAPPDATA%\Programs\tirion\tirion.exe`)
- **SonarScanner** (`sonar-scanner` in `PATH`) if running local/cloud SonarQube scans

---

## 5. Installation

```powershell
# 1. Check local prerequisites
python scripts/check_prerequisites.py

# 2. Install FastAPI control plane dependencies
pip install -e "apps/api[dev]"

# 3. Build Omega TypeScript runtime
cd apps/runner/omega-runtime
npm install
npm run build
cd ../../..

# 4. Install Web App dependencies
cd apps/web
npm install
cd ../..
```

---

## 6. Configuration & Provider Auth

Copy `.env.example` to `.env` in `D:\OWL` and configure the variables you need:

```env
# App & Security
OWL_ENV=development
OWL_SECRET_KEY=change-me-in-production-use-32-plus-chars
OWL_ENCRYPTION_KEY=
OWL_DATABASE_URL=sqlite+aiosqlite:///./owl.db

# URLs
OWL_API_URL=http://localhost:8000
OWL_WEB_URL=http://localhost:3000

# SonarQube (Local or SonarCloud)
SONAR_HOST_URL=http://localhost:9000
SONAR_TOKEN=<your-sonarqube-user-token>

# Tirion Provider Override (optional)
TIRION_BUILD_PROVIDER_PROFILE=google
# TIRION_BUILD_BASE_MODEL=gemini-2.5-flash

# Runner
OWL_RUNNER_NAME=local-runner-1
OWL_RUNNER_TOKEN=dev-runner-token
OWL_SANDBOX_MODE=docker
OWL_WORKSPACES_DIR=./.owl_workspaces
```

### Authenticating Tirion
Tirion stores provider credentials in its protected credential store:

```powershell
# Authenticate your chosen provider (e.g. google, xai, groq, openai, anthropic)
tirion auth set google

# Check effective authentication status without printing secrets
tirion auth status
```

*(If using local **Ollama**, install Ollama, pull a tool-capable model such as `ollama pull qwen2.5-coder:7b`, run `tirion providers refresh --provider ollama`, and set `TIRION_BUILD_PROVIDER_PROFILE=ollama` and `TIRION_BUILD_BASE_MODEL=qwen2.5-coder:7b`.)*

---

## 7. Running OWL Locally

### Step 1 — Start Local Infrastructure (Optional: SonarQube & Postgres)
```powershell
docker compose up -d
```
Local SonarQube will be available at `http://localhost:9000`.

### Step 2 — Start the FastAPI Control Plane (Port 8000)
```powershell
cd apps/api
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Step 3 — Start the OWL Runner
In a new terminal (loading `.env` variables into the process):
```powershell
cd apps/runner
$env:OWL_SANDBOX_MODE = "docker"
python runner.py
```

### Step 4 — Start the Web Frontend (Port 3000)
In a new terminal:
```powershell
cd apps/web
npm run dev
# Or for production build:
# npm run build; npm run start
```

Open **`http://127.0.0.1:3000`** in your browser.

---

## 8. How to Use OWL (Step-by-Step)

1. **Sign In or Register:** Create an operator workspace on the login screen (or click **Explore Demo Mode** to preview without signing in).
2. **Connect a Repository:**
   - Click **Repositories** (or **Manage Repositories** from Overview).
   - Enter a repository name, local path (e.g., `packages/sample-repo`), default branch (`main`), and permission tier:
     - `read_only`: Investigates, runs tests/audits, and writes a Morning Report without modifying files.
     - `branch_modify`: Creates an isolated `owl/task-<id>` branch and allows Tirion to modify files.
     - `pr_create`: Allows branch modifications and PR preparation.
3. **Submit an Overnight Job:**
   - On **Overview**, describe the task in the **New Autonomous Task** prompt box (for example: *"Investigate billing.py, fix the discount calculation bug, run pytest, and prepare a morning report."*).
   - Choose the repository, base branch, permission level, deadline (`30m`, `2h`, `6h`), and whether **Approval Gate** is enabled.
   - Click **Start a Task →** to review the generated **Task Plan** (objective, scope, risk level, selected capabilities), then click **Confirm & Start →**.
4. **Monitor Live Execution:**
   - Watch **Execution Stages** (`Understanding` → `Planning` → `Working` → `Testing` → `Verifying` → `Delivering`), **Workflow Steps**, and the **Execution Timeline & Trust Ledger**.
   - If **Approval Gate** is enabled, the task pauses at `WAITING_FOR_APPROVAL` before file modifications; review the plan and click **Approve** or **Reject**.
5. **Inspect Verification & Morning Report:**
   - Open **Diff & Ledger** to inspect exact Git file diffs on the isolated `owl/task-*` branch.
   - Open **Verification** to check `pytest` / test suite results and SonarQube Quality Gate output.
   - Open **Morning Reports** to read the formatted handoff report or click **Export Markdown** to download it.

---

## 9. Demo Mode (Nexus Commerce)

Clicking **Explore Demo Mode** on the sign-in screen opens a self-contained, deterministic walkthrough pre-loaded with the **Nexus Commerce** overnight engineering mission (*"Prepare Nexus Commerce for its next traffic surge"*):

- **Overview & Jobs:** Pre-populated with the completed Nexus Commerce mission, 5 workflow steps, proposed diffs, and 13 Trust Ledger records.
- **Verification & Morning Reports:** Displays the mission's test/quality summary and the full `MORNING_REPORT.md` deliverable.
- **Deliverables on Disk:** All 8 seeded engineering deliverables are stored in [`demo/nexus-commerce/artifacts/`](demo/nexus-commerce/artifacts/).
- **Safety:** Demo Mode runs entirely in the browser with zero backend writes, no runner execution, and no external API calls.

---

## 10. Security, Git Isolation & Crash Recovery

See [docs/security/THREAT_MODEL.md](docs/security/THREAT_MODEL.md) for the full threat model.

- **Git Branch Isolation:** Modifying jobs always check out a dedicated `owl/task-<id>` branch (`git_ops.py`) and record the base commit SHA without mutating `main` directly.
- **Path Containment & Allowlists:** File paths and CLI arguments are resolved and validated against workspace boundaries; traversal and unauthorized commands are rejected.
- **Docker Sandboxing:** Test execution runs inside disposable containers without exposing `docker.sock` (`sandbox.py`).
- **Secret Handling:** Provider keys are encrypted at rest; control-plane secrets (`OWL_SECRET_KEY`, `OWL_RUNNER_TOKEN`, `SONAR_TOKEN`, etc.) are stripped from Tirion's environment and redacted from logs.
- **Durable Checkpoints & Recovery:** Every Omega superstep persists a `Checkpoint` row. If the runner crashes or a lease expires, stale `RUNNING` jobs transition to `RECOVERING` and resume pending steps without repeating completed work.

---

## 11. Testing & Checks

```powershell
# Backend API & security unit tests
cd apps/api
python -m pytest -v

# Frontend TypeScript check & production build
cd apps/web
npx tsc --noEmit
npm run build
```

---

## 12. Known Limitations

- Live execution requires `tirion`, Docker Desktop, and valid LLM provider quota; if any mandatory dependency is unavailable or rate-limited, OWL reports `FAILED` or `BLOCKED` honestly rather than fabricating success.
- Unattended multi-hour endurance runs (`scripts/run_six_hour_endurance.py`) should be launched from a standalone PowerShell/Terminal session so they are not tied to an interactive IDE session.
- Automated `pytest` execution inside Docker targets Python repositories; repositories without Python tests report `tests not run` honestly.
