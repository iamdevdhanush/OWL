# Deployment Readiness & Release Verification Checklist

> **SIMULATION NOTICE:** Simulated engineering deliverable for the Nexus Commerce Demo Environment. No live deployment or infrastructure changes were executed.

**Related Finding:** Finding 05 — Incomplete release verification (Medium)  
**Evidence Reference:** `scripts/deploy_release.sh`, `infra/release-checklist.yml`

---

## 1. Pre-Release Verification Gate

Before promoting any release ahead of the seasonal traffic event, require automated verification of:

1. **Configuration Completeness:** Verify required environment variables (`DATABASE_URL`, `REDIS_URL`, `WEBHOOK_SIGNING_SECRET`, `LOG_LEVEL`) are present and non-empty without printing secret values.
2. **Database Migration Safety:** Run migration dry-run / lock-timeout check (`SET lock_timeout = '3s'`) and confirm all new indexes use `CONCURRENTLY`.
3. **Dependency & Build Integrity:** Confirm lockfiles are synchronized and production container images build cleanly.
4. **Health & Readiness Probes:** Confirm `/health` and `/ready` verify database connectivity and worker queue reachability.

## 2. Rollback Strategy

- **Application Rollback:** Retain the previous container digest tag and pin Helm/ECS task definition revision for one-command rollback (`< 2 minutes`).
- **Database Compatibility:** Enforce expand-and-contract migrations so application rollback does not break against newly added nullable columns or indexes.
- **Feature Kill Switches:** Gate high-risk checkout/promo changes behind runtime configuration flags.

## 3. Release Acceptance Criteria

- [ ] API schema validation and negative security tests pass in CI.
- [ ] Order lookup query-count regression test passes (`<= 3` queries per page).
- [ ] Worker bounded-retry and idempotency tests pass.
- [ ] Staging smoke test verifies `X-Request-ID` propagation end-to-end.
- [ ] On-call engineer signs off on rollback drill and alert routing.

