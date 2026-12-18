# OWL Architecture

## Overview
OWL separates its **Control Plane** (FastAPI + PostgreSQL), **Web Application** (Next.js + TypeScript), and **Execution Runner** (Omega TypeScript Runtime + Sandboxed Tool/Tirion/SonarQube Executor).

```
+-----------------------------------------------------------------------+
|                       OWL Web App (apps/web)                          |
|  Next.js App Router · TypeScript · Tailwind CSS · SSE Live Stream     |
+----------------------------------+------------------------------------+
                                   | HTTP / SSE
+----------------------------------v------------------------------------+
|                   OWL Control Plane (apps/api)                        |
|  FastAPI · SQLAlchemy · Alembic · Auth · Trust Ledger · Checkpoints   |
+----------------+----------------------------------+-------------------+
                 | PostgreSQL                       | Job Queue / Heartbeat
+----------------v----------------+   +-------------v-------------------+
|  PostgreSQL + Fernet Secrets    |   |   OWL Runner (apps/runner)      |
+---------------------------------+   |  - Omega Runtime (Node/TS)      |
                                      |  - Tirion CLI (headless)        |
                                      |  - Test Runner & SonarScanner   |
                                      |  - Docker Sandbox / Isolation   |
                                      +---------------------------------+
```

## Operating Modes
1. **Local Mode:** All services run locally via `docker-compose.yml` or local dev processes (`uvicorn`, `node`, `next dev`).
2. **Hosted Mode:** The Web App and Control Plane run on a persistent server; one or more **Execution Runners** register via token and pull/execute jobs without relying on short-lived serverless HTTP timeouts.

## Task State Machine
`CREATED` -> `UNDERSTANDING` -> `PLANNING` -> (`WAITING_FOR_APPROVAL`) -> `READY` -> `RUNNING` -> (`PAUSED` | `RECOVERING`) -> `VERIFYING` -> `COMPLETED` | `PARTIALLY_COMPLETED` | `FAILED` | `CANCELLED`

## Recovery & Checkpointing
Every Omega superstep and workflow step transition persists a `Checkpoint` row containing:
- `workflow_id`, `state`, `completed_steps`, `pending_steps`, `git_ref`, `verification_status`, `retry_info`, and `idempotency_key`.
On runner/backend restart, `RECOVERING` reconciles actual Git state and resumes only incomplete steps.

