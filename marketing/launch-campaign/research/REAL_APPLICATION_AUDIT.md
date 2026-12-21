# OWL — Real Application & Data-Source Audit (Phase 1 & 2)

## 1. Real Application Stack

| Component | Real Implementation | Path / URL |
| :--- | :--- | :--- |
| **Frontend Application** | Next.js (`@owl/web`) | `D:\OWL\apps\web\src\app\page.tsx` (`http://127.0.0.1:3000`) |
| **Backend Control Plane** | FastAPI (`app.main:app`) | `D:\OWL\apps\api\app\main.py` (`http://127.0.0.1:8000/api/v1`) |
| **Database** | SQLite (`owl_database_url = sqlite+aiosqlite:///./owl.db`) | `D:\OWL\apps\api\owl.db` |
| **Execution Runner** | Python Runner (`runner.py`) + Omega TypeScript Runtime | `D:\OWL\apps\runner\runner.py` & `apps/runner/omega-runtime/dist/index.js` |
| **Coding Engine** | Tirion CLI (`0.5.0.983+a793bae22837`) | `C:\Users\Admin\AppData\Local\Programs\tirion\tirion.exe` |
| **Test Sandbox** | Docker (`owl-sandbox:latest`, `212MB`, `--network=none`) | `D:\OWL\apps\runner\sandbox.py` |
| **SonarQube Server** | Local SonarQube (`26.12.0.136340`, `owl-sonarqube-1`) | `http://localhost:9000` (Note: `SONAR_TOKEN` & `SONARCLOUD_TOKEN` are unset in shell env) |
| **Trust Ledger & Reports** | Real `/tasks/{id}/events`, `/tasks/{id}/verification`, `/tasks/{id}/report` | `D:\OWL\apps\api\app\api\routes.py` |

## 2. Demo Mode & Mock Data Identified (Strictly Excluded from Video)

- `D:\OWL\apps\web\src\lib\demoData.ts` (`DEMO_BANNER_TEXT`, `DEMO_REPO`, `DEMO_TASK`, `DEMO_VERIFICATION`) and the `"Explore demo"` button (`setDemoMode(true)`) in `page.tsx`.
- **Policy:** Zero Demo Mode screens, zero `demo@owl.local` sessions, zero `DEMO MODE` banners, and zero `DEMO_TASK` / `sample-billing-service` fixtures may appear anywhere in the final video. Every frame of OWL UI footage must come from an authenticated real session (`Bearer` token) connected to `http://127.0.0.1:8000` and `D:\OWL\apps\api\owl.db`.

