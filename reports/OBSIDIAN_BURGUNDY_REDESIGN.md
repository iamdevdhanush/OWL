# OWL — Obsidian & Burgundy Visual Identity Redesign Report

**Date:** 2026-12-21  
**Scope:** `apps/web/src/` + `apps/web/tailwind.config.ts` (No backend rewrites, no commits/pushes)

---

## 1. Colour System Implemented
All orange-and-white tokens (`#F23D00`, `#f97316`, `tactical-*`) were removed (`0` remaining matches) and replaced with CSS variables in `apps/web/src/app/globals.css` and `apps/web/tailwind.config.ts`:
- **Light Theme (Porcelain & Ivory):** Background `#F4F0EB`, Card `#FBF8F4`, Elevated `#EDE7E1`, Text `#292326`, Muted `#898087`, Border `#DED5D4`, Primary `#542638` (Deep Burgundy), Hover `#793D53` (Wine), Highlight `#B98B99` (Dusty Rose).
- **Dark Theme (Obsidian):** Background `#171416`, Card `#201B1E`, Elevated `#282226`, Text `#F4F0EB`, Muted `#A3989E`, Border `#362D32`, Primary `#793D53` (Wine), Hover `#8D4B63`, Highlight `#B98B99` (Dusty Rose).
- **Semantic Accents:** Success `#648675`, Warning `#B58A62`, Error `#B76C70`, Info `#8C8199`.

---

## 2. Typography & Theme Persistence
- **Fonts (`apps/web/src/app/layout.tsx`):** `Manrope` (`--font-sans`) + `IBM Plex Mono` (`--font-mono`) via `next/font/google`.
- **Theme Switching (`apps/web/src/app/page.tsx`):** Light/Dark toggle persisted in `localStorage("owl_theme")` and applied via `html.dark` class.

---

## 3. Components & Screens Redesigned
- **`apps/web/src/app/icon.svg` & `OwlShell.tsx`:** Updated `OwlMark` pupils & favicon to `#793D53` Wine on `#171416`/`#FBF8F4`, added `JobTimeline` (6 backend-driven stages: `Understanding`, `Planning`, `Working`, `Testing`, `Verifying`, `Delivering`), and refined `MorningReportView` and `StatusBadge`.
- **`apps/web/src/app/page.tsx`:**
  - **Onboarding:** `"Give OWL the night. Wake up to what matters."` / `"Your autonomous digital worker. Ready when you are."`
  - **Overview:** `"What needs to get done?"`, `"Give OWL a task and a deadline. It plans, executes and works independently while you're away."`, centered task composer (`Start a task`), real DB counts (`Active Jobs`, `Completed Jobs`, `Requiring Attention`), and Recent Jobs + Morning Reports.
  - **Active Job (`live`), Jobs, Repositories, Task Details, Verification, Morning Reports, Settings:** Unified `.owl-card` / `.owl-panel` / `.owl-btn-primary` / `.owl-btn-secondary` system with subtle `.owl-reveal` transitions and `prefers-reduced-motion` support.

---

## 4. Verification Results
- **Leftover orange check (`Select-String`):** `0` matches across `apps/web/src/`.
- **Production Build (`npm run build` in `apps/web`):** Exit `0` (TypeScript, ESLint, and Next.js static generation passed).
- **Playwright Live Verification (`http://127.0.0.1:3000`):**
  - `PAGE_ERRORS: []`
  - `DARK_ACTIVE: True` (theme switch verified)
  - `MOBILE_OVERFLOW: False` (`390x844`)
  - Screenshots verified: `ob_onboarding_light.png`, `ob_overview_light.png`, `ob_overview_dark.png`, `ob_live_dark.png`, `ob_mobile_dark.png`.
- **Backend Functionality Preserved:** All API contracts, SSE streaming, auth, approvals, and Demo Mode remain intact.

