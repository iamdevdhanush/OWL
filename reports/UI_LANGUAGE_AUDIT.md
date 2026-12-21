# OWL — Frontend UI & Product Language Audit

**Date:** 2026-12-21  
**Scope:** `apps/web/src/app/layout.tsx`, `apps/web/src/components/OwlShell.tsx`, `apps/web/src/app/page.tsx`, `apps/web/src/lib/demoData.ts`

---

## 1. Misaligned Copy & Terminology Identified

| File / Location | Existing Copy / UI | Issue | Replacement Direction |
| :--- | :--- | :--- | :--- |
| `layout.tsx:5-6` | `"OWL — Autonomous Development Team"` / `"Your development team doesn't clock out."` | Old slogan / dev-team framing | `"OWL — Overnight Engineering"` / `"Give OWL the night. Get the work by morning."` |
| `OwlShell.tsx:83-90` | `TASKS`, `REPORTS` | Generic task-board labels | `JOBS`, `MORNING REPORTS` |
| `OwlShell.tsx:188` | `"MORNING BRIEFING // EVIDENCE DOSSIER"` | Overly dramatic dossier jargon | `"MORNING REPORT"` |
| `page.tsx` (Onboarding) | `"AUTONOMOUS DEV TEAM"`, `"NIGHT SHIFT // AUTONOMOUS DEV TEAM"`, `"SHIPPING CODE WITH RECEIPTS"` | Old marketing slogan & dev-team framing | `"OWL — Overnight Engineering"`, `"GIVE OWL THE NIGHT. GET THE WORK BY MORNING."`, `"An autonomous engineering agent that investigates, executes, verifies and reports while you're away."` |
| `page.tsx` (Overview Hero) | Huge `"SHIPPING CODE WITH RECEIPTS"` hero banner + 4-step `"HOW TO USE OWL"` box + `"TASK DOSSIERS"` + `"CASE FILE"` | Wastes above-the-fold space; hides the primary job creation action; uses detective/dossier metaphors | Remove giant hero & widget clutter; lead directly with `"What should OWL work on tonight?"` + **Create overnight job** form + real 3-card job overview (`Active jobs`, `Completed jobs`, `Needs attention`) + recent reports |
| `page.tsx` (Empty / Status states) | `"NO ACTIVE DOSSIERS YET"`, `"OPEN A TASK TO LOAD..."`, generic caps | Not aligned with functional overnight engineering copy | Exact functional microcopy: `"No overnight jobs yet. Give OWL its first task."`, `"Your morning reports will appear here once a job finishes."`, `"OWL needs your approval before continuing this operation."`, `"Execution stopped. Review the failure details and resume when ready."`, `"Execution completed. Review the changes and verification evidence."` |
| `page.tsx` (Job Creation) | Missing workspace/branch input; terse permission labels (`READ-ONLY`, `BRANCH MODIFY`) | Doesn't explain permitted actions or allow branch specification | Add optional branch/workspace input, clear human-readable permission descriptions, max runtime budget, and example placeholder |
| `page.tsx` (Live Monitoring) | Static step list without real stage progression indicator or elapsed time | Hard to see current stage (`Investigating` → `Planning` → `Executing` → `Testing` → `Verifying` → `Report`) at a glance | Add backend-driven stage strip + elapsed time + last heartbeat + state-specific banner for approval/failure/completion |

---

## 2. Preserved Elements
- Warm stone `#F2F1EC` engineering grid, crisp `#111111` `1.5px` borders, restrained `#F23D00` Signal Orange accents, and the geometric `OwlMark` + `ServiceIcon` assets.
- All backend API calls, SSE live streaming, auth flow, Demo Mode separation, and accessible form `htmlFor`/`id` bindings.

