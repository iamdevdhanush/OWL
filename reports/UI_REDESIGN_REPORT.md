# OWL — UI Redesign & Product Language Alignment Report

**Date:** 2026-12-21  
**Scope:** `apps/web/src/` (No commits or pushes made)

---

## 1. Pages & Components Redesigned

| File / Screen | Key Changes |
| :--- | :--- |
| **`apps/web/src/app/layout.tsx`** | Updated metadata title to `"OWL — Overnight Engineering"` and description to `"Give OWL the night. Get the work by morning."`. |
| **`apps/web/src/components/OwlShell.tsx`** | Updated `NAV_ITEMS` (`OVERVIEW`, `JOBS`, `REPOSITORIES`, `VERIFICATION`, `MORNING REPORTS`, `SETTINGS`), expanded `StatusBadge` for all overnight job lifecycle states (`INVESTIGATING`, `EXECUTING`, `TESTING`, `AWAITING_APPROVAL`, `BLOCKED`, `INTERRUPTED`), and updated `MorningReportView` header to `"MORNING REPORT // ENGINEERING HANDOFF"`. |
| **`apps/web/src/app/page.tsx` (`onboarding`)** | Replaced `"SHIPPING CODE WITH RECEIPTS"` & `"AUTONOMOUS DEV TEAM"` with `"GIVE OWL THE NIGHT. GET THE WORK BY MORNING."`, `"An autonomous engineering agent that investigates, executes, verifies and reports while you're away."`, and removed the 4-box workflow clutter. |
| **`apps/web/src/app/page.tsx` (`overview`)** | Removed the giant hero banner and quick-guide clutter. Replaced with `"OWL / OVERNIGHT ENGINEERING"`, `"What should OWL work on tonight?"`, prominent **CREATE OVERNIGHT JOB** form (task prompt, repo, branch/workspace, clear permission scope labels, max runtime `30m`/`2h`/`6h`, approval gate), 3 real DB-backed KPI cards (`ACTIVE JOBS`, `COMPLETED JOBS`, `REQUIRING ATTENTION`), and 2-column **Overnight Jobs** + **Recent Morning Reports** panels. |
| **`apps/web/src/app/page.tsx` (`tasks` & `live`)** | Renamed `"TASK DOSSIERS"` / `"CASE FILE"` to `"OVERNIGHT JOBS"` / `"JOB"`; added `started_at`, `last_heartbeat_at`, `current_agent`, and backend-driven status banners (`"OWL needs your approval..."`, `"Execution stopped..."`, `"Execution completed..."`). |
| **`apps/web/src/app/page.tsx` (`verification` & `reports`)** | Independent `PASSED`/`FAILED`/`NOT RUN` badges for `TEST SUITES` and `SONARQUBE ANALYSIS`; job selector in `MORNING REPORTS` and empty state `"Your morning reports will appear here once a job finishes."`. |

---

## 2. Verification Executed
- **`npm run build` (`apps/web`):** Exit `0` (TypeScript, ESLint, and production Next.js bundle succeeded).
- **Playwright Live Verification (`http://127.0.0.1:3000`):**
  - `PAGE_ERRORS: []` across `onboarding`, `overview`, `live`, and `reports`.
  - Mobile (`390x844`) responsive check: `MOBILE_OVERFLOW: False`.
  - Visual screenshots inspected: `ui_onboarding.png`, `ui_overview.png`, `ui_live.png`, `ui_mobile.png`.
- **Preserved:** All backend API integrations, SSE streaming, auth, Demo Mode separation, and accessible form labels.

