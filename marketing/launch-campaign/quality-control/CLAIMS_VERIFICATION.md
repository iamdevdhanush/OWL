# OWL — Product Accuracy & Claims Verification

| Claim / Visual in Film | Observed Evidence Source | Status |
| :--- | :--- | :--- |
| `billing.py` bug (`price - percent` -> `price * (1 - percent / 100)`) | `FIRST_REAL_OWL_EXECUTION.md` (`Task ID: 1fd4817f-85a5-4c4e-8eff-2b942483343c`) | **VERIFIED** |
| Omega coordinates investigation & planning (`planner -> investigator -> coding -> testing -> auditor`) | `apps/runner/omega-runtime/src/index.ts` & `owl_launch` live UI | **VERIFIED** |
| Tirion CLI (`0.5.0.983`) executes the `billing.py` code change | `FIRST_REAL_OWL_EXECUTION.md` | **VERIFIED** |
| Docker `owl-sandbox:latest` (`--network=none`) runs `pytest -q` (`4 passed in 0.07s`) | `FIRST_REAL_OWL_EXECUTION.md` | **VERIFIED** |
| Local SonarQube fresh scan (`QUALITY GATE: OK`, `0` issues, `CE Task: ac5fec8f-4863-4098-9671-388c121b2892`) | `FIRST_REAL_OWL_EXECUTION.md` (explicitly labelled **Local SonarQube**, not remote SonarCloud) | **VERIFIED** |
| Morning Report & Trust Ledger evidence | Live OWL UI `Reports` & `Task Details` screens | **VERIFIED** |
| No claim of auto-merging without human approval, universal bug fixing, or 6-hour endurance completion | Script & on-screen copy checked | **VERIFIED** |

