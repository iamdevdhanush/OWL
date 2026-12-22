# Background Job Reliability & Recovery Design

> **SIMULATION NOTICE:** Simulated engineering deliverable for the Nexus Commerce Demo Environment. No live worker queues or retry policies were altered.

**Related Finding:** Finding 03 — Unreliable retry and recovery behaviour (High)  
**Evidence Reference:** `src/workers/fulfillment_worker.py`, `src/workers/webhook_dispatcher.py`

---

## 1. Current Reliability Gaps

In the simulated codebase review, background workers exhibit three failure modes under downstream slowdowns:
- **Unbounded or Immediate Retries:** Transient HTTP 502/503 responses from payment/shipping providers trigger tight retry loops, amplifying load.
- **Missing Idempotency Keys:** A worker crash after charging or dispatching a webhook but before committing job completion causes duplicate execution on restart.
- **Stuck In-Progress Jobs:** If a worker process terminates unexpectedly, claimed jobs remain in `PROCESSING` indefinitely without lease expiration.

## 2. Bounded Retry Policy

- **Retry Budget:** Maximum `5` attempts per job.
- **Backoff Schedule:** Exponential backoff with full jitter (`base=2s`, `cap=60s`: ~2s, 4s, 8s, 16s, 32s).
- **Non-Retryable Classification:** Immediately move `400` / `401` / `422` permanent failures to `DEAD_LETTER` rather than burning retry budget.

## 3. Idempotency Protection

- Require a deterministic `idempotency_key` (`{job_type}:{order_id}:{attempt_scope}`) persisted in a unique-constrained `job_executions` table before calling external providers.
- Pass `Idempotency-Key` headers to payment and notification providers where supported.
- Wrap state transitions (`PENDING -> PROCESSING -> COMPLETED`) in atomic conditional updates (`WHERE state = 'PROCESSING' AND lease_owner = :worker_id`).

## 4. Failure Visibility & Recovery Behaviour

- Attach a `lease_expires_at` timestamp (`now + 60s`) renewed via worker heartbeat.
- On startup or periodic sweep, transition expired `PROCESSING` jobs to `RECOVERING`, inspect persisted side-effect checkpoints, and either safely resume or escalate to `FAILED_NEEDS_REVIEW`.
- Emit structured failure events with `job_id`, `attempt`, `error_class`, and `next_retry_at` for operations visibility.

