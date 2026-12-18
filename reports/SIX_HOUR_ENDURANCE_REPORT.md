# OWL — Six-Hour Unattended Endurance Report

**Status:** `PENDING_EXTERNAL_EXECUTION`

## Summary
A genuine six-hour unattended endurance run (`21,600` continuous seconds) cannot be completed within an interactive agent turn and has **not** been simulated or fabricated.

## Prepared Endurance Harness
- **Script:** [scripts/run_six_hour_endurance.py](file:///d:/OWL/scripts/run_six_hour_endurance.py)
- **Output Log:** `reports/six_hour_endurance.jsonl`
- **How to Execute (6 continuous hours):**
  ```powershell
  # 1. Start PostgreSQL & SonarQube
  docker compose -f d:\OWL\docker-compose.yml up -d
  # 2. Start Control Plane, Runner, and Endurance Harness
  cd d:\OWL\apps\api; uvicorn app.main:app --port 8000
  cd d:\OWL\apps\runner; python runner.py
  python d:\OWL\scripts\run_six_hour_endurance.py
  ```

