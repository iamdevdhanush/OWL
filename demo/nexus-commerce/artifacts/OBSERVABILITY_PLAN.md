# Observability & Request Correlation Plan

> **SIMULATION NOTICE:** Simulated engineering deliverable for the Nexus Commerce Demo Environment.

**Related Finding:** Finding 04 — Inconsistent request correlation (Medium)  
**Evidence Reference:** `src/middleware/logging.py`, `src/workers/context.py`

---

## 1. Objective

Ensure every customer checkout, API call, database query, and asynchronous background job shares a single traceable `request_id` / `correlation_id` so incidents during the seasonal traffic surge can be diagnosed in seconds rather than manually pieced together across log streams.

## 2. Correlation ID Propagation

- **Ingress Middleware:** Accept an incoming `X-Request-ID` header (validated to safe alphanumeric/UUID characters) or generate a UUIDv4 at the API edge.
- **Context Binding:** Store `correlation_id` in `contextvars` for the duration of the HTTP request and return `X-Request-ID` on every response (including `4xx`/`5xx` errors).
- **Async Worker Handoff:** Embed `correlation_id` in every queued job envelope so worker logs inherit the originating request context.

## 3. Structured Logging Standard

Standardise all API and worker log lines to single-line JSON containing:
- `timestamp` (UTC ISO-8601)
- `level` (`INFO`, `WARN`, `ERROR`)
- `service` (`nexus-api`, `nexus-worker`)
- `correlation_id`
- `order_id` / `job_id` (when applicable)
- `duration_ms`
- `event` & `error_code`

Explicitly redact `authorization`, `cookie`, `api_key`, and payment tokens at the logger formatter level.

## 4. Metrics & Alerting Recommendations

- **API Latency & Error Rate:** Alert if `p95 > 450ms` or `5xx > 1%` over a 3-minute rolling window.
- **Database Pool Saturation:** Alert if active connections exceed `80%` of pool max.
- **Dead-Letter Queue Growth:** Alert immediately on any `DEAD_LETTER` transition for checkout/settlement jobs.

