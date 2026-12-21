# OWL — Creative Direction ("After Hours")

## 1. Core Creative Idea

**Your team finishes work. OWL keeps working.**

OWL is not presented as an "AI assistant" or an architecture diagram. It is presented as a quiet, reliable engineering teammate that takes the night shift: a real task enters, Omega orchestrates the workflow, Tirion edits the code on an isolated branch, Docker verifies the tests, SonarQube checks the quality gate, and the Trust Ledger records every piece of evidence for morning review.

## 2. Anti-PowerPoint Manifesto

This production explicitly bans:
- 3-column feature-card grids.
- Bullet-point capability lists.
- Static full-page screenshots pretending to be video.
- Generic glowing particles, neon gradients, or artificial 3D props.

Instead, the film uses **continuous live product cinematography**:
1. **Live-Recorded Interactions (`1920x1080`):** Real cursor movement, real typing into `"What would you like OWL to take care of?"`, real click transitions into the Live Workspace, real scrolling through the Trust Ledger and Git diff, and real Verification views.
2. **Real Terminal & Code Execution:** Genuine `git diff` of `packages/sample-repo/billing.py` and genuine `docker run --network=none ... pytest -q` (`4 passed in 0.07s`) + **Local SonarQube** (`QUALITY GATE: OK`).
3. **Minimal Editorial Typography:** Short 2–4 word phrases (`"Your team signs off."`, `"OWL keeps working."`, `"Omega orchestrates."`, `"Tirion executes."`, `"Verified by morning."`) — never paragraphs.
4. **Integrated Soundscape:** Warm, understated late-night electronic minimalism (soft Rhodes-like chord progression, subtle clock/mechanical foley, tactile UI clicks on real button presses, crisp harmonic resolve).

## 3. 38-Second Commercial Arc

- **`00.0s – 05.0s` — Opening (Handoff):** Deep charcoal `#181917`. Clock ticks past `18:30` into `02:14 UTC`. A real SonarCloud finding (`python:S3516`, `AaKJEvrdsHYeWLqgrk8T`) surfaces in `apps/runner/capability_exec.py`. *"Your team signs off. Technical debt doesn't."*
- **`05.0s – 11.0s` — OWL Reveal & Live Delegation:** Smooth aperture reveal into the **live running OWL workspace** (`1920x1080`). `OwlMark` draws into the header. Live cursor types `"Investigate and fix failing discount test in billing.py"` and clicks **`Assign to OWL`**.
- **`11.0s – 21.0s` — Engineering in Motion (Omega -> Tirion):** Live recording of the OWL `Live Workspace` stepping through `planner -> investigator -> coding`, seamlessly cutting to a macro view of **Tirion** applying the exact fix in `packages/sample-repo/billing.py` (`- price - percent` -> `+ price * (1 - percent / 100)`).
- **`21.0s – 28.0s` — Verification & Payoff:** Live macro cut to **Docker `owl-sandbox:latest`** executing `pytest -q` (`4 passed in 0.07s`, `--network=none`), followed by the live OWL **Verification** screen and **Local SonarQube `QUALITY GATE: OK`**.
- **`28.0s – 34.0s` — Trust Ledger (Morning Review):** Live scroll/reveal of the **Trust Ledger & Checkpoints** (`SIGKILL` recovery verified `3/3`, append-only PostgreSQL ledger). *"Inspectable by morning."*
- **`34.0s – 38.0s` — Brand Close:** Clean return to `#181917` Night Shift charcoal. `OwlMark` + `"OWL"` + `"Your team signs off. OWL keeps working."` + `github.com/iamdevdhanush/OWL`.

