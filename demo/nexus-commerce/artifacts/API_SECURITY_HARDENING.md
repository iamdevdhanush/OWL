# API Security Hardening Proposal

> **SIMULATION NOTICE:** Simulated engineering deliverable for the Nexus Commerce Demo Environment. Proposed schemas and controls have not been applied to a live codebase.

**Related Finding:** Finding 01 — Insufficient request validation (Critical)  
**Evidence Reference:** `src/api/routes/orders.py`, `src/api/routes/webhooks.py`

---

## 1. Problem Statement

Several public and internal API endpoints accept loosely typed dictionaries or unvalidated query parameters without upper bounds on string lengths, array sizes, or pagination limits. Error responses also vary between raw framework exceptions and ad-hoc JSON objects, leaking internal detail in edge cases.

## 2. Validation Strategy

### 2.1 Strict Request Schemas
- Replace raw `dict` / `Any` request bodies with explicit strict schema models (`extra="forbid"`).
- Enforce bounded numeric ranges (`quantity: conint(ge=1, le=100)`, `limit: conint(ge=1, le=100)`).
- Enforce explicit string constraints (`currency: constr(pattern="^[A-Z]{3}$")`, bounded note/address fields).

### 2.2 Payload Size & Rate Protection
- Reject request bodies exceeding `256 KB` on standard checkout/order routes with HTTP `413 Payload Too Large`.
- Cap batch array inputs (e.g., max `50` line items per checkout request) before database or pricing logic runs.

## 3. Authentication & Authorisation Considerations

- Require explicit user/workspace ownership predicates on all order lookup endpoints (`WHERE id = :order_id AND account_id = :current_account_id`) to prevent horizontal privilege escalation (IDOR).
- Verify webhook HMAC signatures using constant-time comparison (`hmac.compare_digest`) before parsing JSON payloads.
- Ensure validation errors never echo back bearer tokens, session cookies, or internal stack traces.

## 4. Standardised Error Handling

Adopt a single deterministic error envelope across all endpoints:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "request_id": "req_01J...",
    "details": [
      { "field": "items[0].quantity", "reason": "must be >= 1" }
    ]
  }
}
```

## 5. Security Test Plan (Simulated)

1. **Oversized Payload Test:** Submit a `512 KB` JSON payload to `/v1/orders` -> expect `413` without worker memory spike.
2. **Extra Field Injection:** Include `"is_admin": true` or `"discount_override": 100` in checkout payload -> expect `422` (`extra="forbid"`).
3. **Boundary & Negative Values:** Test `quantity: -5`, `limit: 100000`, and malformed UUIDs -> expect `422` with standardised envelope.
4. **Cross-Account Order Access:** Request another account's `order_id` -> expect `404` / `403` without leaking existence.

