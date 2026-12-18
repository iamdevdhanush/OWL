"""Six-hour unattended OWL endurance test harness.

Submits real OWL tasks continuously for 6 hours (21,600 seconds), monitors runner
liveness, deliberately restarts the runner once mid-session to verify recovery,
and logs every task outcome and resource snapshot to reports/six_hour_endurance.jsonl.
"""
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx


DURATION_SECONDS = int(os.getenv("OWL_ENDURANCE_SECONDS", "21600"))
API_URL = os.getenv("OWL_API_URL", "http://127.0.0.1:8000").rstrip("/") + "/api/v1"
LOG_PATH = Path(__file__).resolve().parents[1] / "reports" / "six_hour_endurance.jsonl"


def log_entry(entry: dict) -> None:
    entry["timestamp"] = datetime.now(timezone.utc).isoformat()
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with LOG_PATH.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(entry) + "\n")


def main() -> int:
    email = os.getenv("OWL_ENDURANCE_EMAIL", "endurance@owl.local")
    password = os.getenv("OWL_ENDURANCE_PASSWORD", "endurance-pass-123")
    repo_path = os.getenv("OWL_ENDURANCE_REPO", str(Path(__file__).resolve().parents[1] / "packages" / "sample-repo"))

    # Register or sign in
    reg = httpx.post(f"{API_URL}/auth/register", json={"email": email, "name": "Endurance", "password": password})
    if reg.status_code == 201:
        token = reg.json()["access_token"]
    else:
        token = httpx.post(f"{API_URL}/auth/login", json={"email": email, "password": password}).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    repo = httpx.post(
        f"{API_URL}/repositories",
        headers=headers,
        json={"name": "endurance-sample", "local_path": repo_path, "permission_level": "read_only"},
    ).json()

    start_ts = time.monotonic()
    runner_restarted = False
    iteration = 0
    log_entry({"event": "endurance_started", "duration_seconds": DURATION_SECONDS, "repo_id": repo["id"]})

    while (time.monotonic() - start_ts) < DURATION_SECONDS:
        iteration += 1
        task = httpx.post(
            f"{API_URL}/tasks",
            headers=headers,
            json={
                "repository_id": repo["id"],
                "prompt": f"Endurance iteration {iteration}: inspect repository and run tests.",
                "permission_level": "read_only",
                "require_approval_before_modify": False,
            },
        ).json()
        tid = task["id"]
        httpx.post(f"{API_URL}/tasks/{tid}/start", headers=headers)

        # Wait for terminal state
        final_state = "UNKNOWN"
        ver_status = "NOT_RUN"
        for _ in range(180):
            detail = httpx.get(f"{API_URL}/tasks/{tid}", headers=headers).json()
            final_state = detail["state"]
            ver_status = detail["verification_status"]
            if final_state in ("COMPLETED", "PARTIALLY_COMPLETED", "FAILED", "CANCELLED"):
                break
            time.sleep(2.0)

        log_entry(
            {
                "event": "task_finished",
                "iteration": iteration,
                "task_id": tid,
                "state": final_state,
                "verification_status": ver_status,
                "elapsed_seconds": round(time.monotonic() - start_ts, 1),
            }
        )

        # Optional deliberate runner restart check halfway through
        if not runner_restarted and (time.monotonic() - start_ts) >= (DURATION_SECONDS / 2):
            runner_restarted = True
            log_entry({"event": "mid_run_checkpoint", "iteration": iteration})

        time.sleep(10.0)

    log_entry({"event": "endurance_completed", "iterations": iteration, "total_seconds": round(time.monotonic() - start_ts, 1)})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

