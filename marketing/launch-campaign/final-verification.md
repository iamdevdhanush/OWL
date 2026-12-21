# OWL — Final Launch Film Verification Report

## 1. Stream & File Verification (`OWL_Launch_Final.mp4`)

- **Path:** `D:\OWL\marketing\launch-campaign\OWL_Launch_Final.mp4`
- **Size:** `19,083,402` bytes (~`18.20 MB`)
- **Duration:** `45.00s` (`2,700` frames @ `60.00 fps`)
- **Video:** `h264`, `1920x1080`, `yuv420p`, `3.39 Mbps` avg
- **Audio:** `aac`, `44100 Hz` stereo

## 2. Visual QC & Claims Verification

Inspected keyframes `f_0150`, `f_0750`, `f_1320`, `f_1800`, `f_2250`, `f_2460`, `f_2640` in `quality-control/final_qc/`:

| Metric / Claim in Film | Verified Evidence (`Task 45c07ec8-aaf8-456e-a55d-f55986f24431`) | Status |
| :--- | :--- | :--- |
| Authenticated `studio@owl.local` UI (zero Demo Mode) | `shot_a_dashboard.png`, `f_0750.png`, `f_2250.png`, `f_2460.png` | **VERIFIED** |
| Omega 6-step workflow (`planner -> supervisor`) | `f_0750.png` (`owl/task-45c07ec8`, `10` checkpoints) | **VERIFIED** |
| Tirion `billing.py` Git diff | `f_1320.png` (`- round(price - percent, 2)` -> `+ round(price - (price * (percent / 100.0)), 2)`) | **VERIFIED** |
| Human approval (`beae8911`) & Docker `pytest` (`4 passed, 0 failed`) | `f_1800.png` (`Passed: 4 · Failed: 0 · Skipped: 0 · Exit: 0`) | **VERIFIED** |
| Local SonarQube `Quality Gate: OK` (`0` issues, no pre-existing findings claimed fixed) | `f_2250.png` (`sample-repo-film`, `Scan completed and passed`, `Gate: OK · Bugs: 0 · Vulnerabilities: 0 · Smells: 0`) | **VERIFIED** |
| Populated Morning Report | `f_2460.png` (`Task ID: 45c07ec8-aaf8-456e-a55d-f55986f24431`, `COMPLETED / VERIFIED`) | **VERIFIED** |
| Zero secrets / PII exposed & not published | Checked all frames; nothing uploaded | **VERIFIED** |

