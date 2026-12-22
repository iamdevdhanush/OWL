# Database Optimization Plan

> **SIMULATION NOTICE:** Simulated engineering deliverable for the Nexus Commerce Demo Environment. Query plans and index proposals are illustrative for the demo scenario.

**Related Finding:** Finding 02 — Inefficient order lookup queries (High)  
**Evidence Reference:** `src/repositories/order_repo.py`, `migrations/0014_orders_schema.sql`

---

## 1. Query Analysis

Simulated inspection of the Nexus Commerce order retrieval paths highlighted three primary bottlenecks under concurrent read traffic:

1. **Unindexed Customer History Sort:** `GET /v1/orders?customer_id=...` filters by `customer_id` and orders by `created_at DESC`, triggering a sort/filter scan as order volume grows.
2. **N+1 Line-Item & Shipment Queries:** Fetching a page of 25 orders issues 1 query for orders followed by up to 25 queries for `order_items` and 25 queries for `shipments`.
3. **Offset Pagination Degradation:** Deep pagination (`OFFSET 5000`) forces PostgreSQL to scan and discard thousands of rows during high-traffic order status polling.

## 2. Index Recommendations

Add targeted composite indexes using `CREATE INDEX CONCURRENTLY` to avoid write locks during deployment:

- `idx_orders_customer_created_at`: `ON orders (customer_id, created_at DESC)` — covers customer order history listings.
- `idx_orders_status_updated_at`: `ON orders (status, updated_at DESC)` — covers worker reconciliation and operations queues.
- `idx_order_items_order_id`: `ON order_items (order_id)` — supports batched `IN (...)` / `selectinload` hydration.

## 3. Query & Round-Trip Reduction

- Replace per-order lazy loading with eager batched loading (`selectinload` / single `JOIN` projection) to collapse 51 round trips into **2–3 bounded queries** per page.
- Introduce keyset (cursor) pagination `(created_at, id)` for high-frequency order feeds.
- Project only required summary columns on list endpoints instead of `SELECT *` including large JSON metadata blobs.

## 4. Regression Test Strategy

- Add a query-count assertion test (`assert_max_queries(3)`) around `list_customer_orders` with 50 seeded orders.
- Capture `EXPLAIN (ANALYZE, BUFFERS)` in staging to confirm index-only or index-scan plans replace sequential scans before the traffic event.

