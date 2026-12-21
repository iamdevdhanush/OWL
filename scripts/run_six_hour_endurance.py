"""Unattended OWL endurance harness for preflight and official 6-hour Night Shift runs.

Writes structured UTC-timestamped JSONL events, human-readable night-shift.log,
and session-summary.json into separated runs/preflight/ or runs/evidence/ directories.
"""
import argparse
import json
import os
import re
import signal
import subprocess
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

import httpx


ROOT_DIR = Path(__file__).resolve().parents[1]
SECRET_PATTERNS = [
    re.compile(r"(sk-[A-Za-z0-9\-_]{20,})"),
    re.compile(r"(ghp_[A-Za-z0-9]{20,})"),
    re.compile(r"(github_pat_[A-Za-z0-9_]{20,})"),
    re.compile(r"(squ_[A-Za-z0-9]{20,})"),
    re.compile(r"(Bearer\s+[A-Za-z0-9\-_\.]{16,})", re.IGNORECASE),
]


def redact(text: str) -> str:
    out = text
    for pat in SECRET_PATTERNS:
        out = pat.sub("[REDACTED]", out)
    return out


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_commit_sha() -> str:
    try:
        res = subprocess.run(
            ["git", "-c", f"safe.directory={ROOT_DIR.as_posix()}", "-C", str(ROOT_DIR), "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        if res.returncode == 0 and res.stdout.strip():
            return res.stdout.strip()
    except Exception:
        pass
    return "unknown"


class EnduranceRecorder:
    def __init__(self, run_dir: Path, run_id: str, mode: str, commit_sha: str, repo_id: str) -> None:
        self.run_dir = run_dir
        self.run_id = run_id
        self.mode = mode
        self.commit_sha = commit_sha
        self.repo_id = repo_id
        self.events_path = run_dir / "endurance-events.jsonl"
        self.log_path = run_dir / "night-shift.log"
        self.summary_path = run_dir / "session-summary.json"
        self.seen_ids: set[str] = set()
        self.run_dir.mkdir(parents=True, exist_ok=True)

        # Official runs also mirror to top-level runs/ deliverables
        self.mirror_dir = ROOT_DIR / "runs" if mode == "official" else None

    def record(self, event_name: str, data: dict) -> dict:
        event_id = str(uuid.uuid4())
        while event_id in self.seen_ids:
            event_id = str(uuid.uuid4())
        self.seen_ids.add(event_id)

        entry = {
            "event_id": event_id,
            "run_id": self.run_id,
            "mode": self.mode,
            "commit_sha": self.commit_sha,
            "timestamp": utc_now(),
            "event": event_name,
            **data,
        }
        line = json.dumps(entry) + "\n"
        with self.events_path.open("a", encoding="utf-8") as fh:
            fh.write(line)
        log_line = f"[{entry['timestamp']}] [{self.run_id}] {event_name}: {json.dumps(data)}\n"
        with self.log_path.open("a", encoding="utf-8") as fh:
            fh.write(log_line)

        if self.mirror_dir:
            with (self.mirror_dir / "endurance-events.jsonl").open("a", encoding="utf-8") as fh:
                fh.write(line)
            with (self.mirror_dir / "night-shift.log").open("a", encoding="utf-8") as fh:
                fh.write(log_line)
        return entry

    def write_summary(self, summary: dict) -> None:
        payload = json.dumps(summary, indent=2) + "\n"
        self.summary_path.write_text(payload, encoding="utf-8")
        if self.mirror_dir:
            (self.mirror_dir / "session-summary.json").write_text(payload, encoding="utf-8")


def authenticate(api_url: str, email: str, password: str) -> str:
    reg = httpx.post(
        f"{api_url}/auth/register",
        json={"email": email, "name": "Endurance", "password": password},
        timeout=10.0,
    )
    if reg.status_code == 201:
        return reg.json()["access_token"]
    login = httpx.post(
        f"{api_url}/auth/login",
        json={"email": email, "password": password},
        timeout=10.0,
    )
    login.raise_for_status()
    return login.json()["access_token"]


def main() -> int:
    parser = argparse.ArgumentParser(description="OWL Unattended Endurance Harness")
    parser.add_argument("--mode", choices=["preflight", "official"], default="preflight")
    parser.add_argument("--duration-seconds", type=int, default=int(os.getenv("OWL_ENDURANCE_SECONDS", "21600")))
    parser.add_argument("--interval-seconds", type=int, default=15)
    parser.add_argument("--heartbeat-seconds", type=int, default=60)
    parser.add_argument("--permission-level", choices=["read_only", "branch_modify"], default="read_only")
    parser.add_argument("--repo-path", default=os.getenv("OWL_ENDURANCE_REPO", str(ROOT_DIR / "packages" / "sample-repo")))
    parser.add_argument("--run-id", default="")
    args = parser.parse_args()

    api_url = os.getenv("OWL_API_URL", "http://127.0.0.1:8000").rstrip("/") + "/api/v1"
    email = os.getenv("OWL_ENDURANCE_EMAIL", "endurance@owl.local")
    password = os.getenv("OWL_ENDURANCE_PASSWORD", "endurance-pass-123")
    commit_sha = get_commit_sha()
    run_id = args.run_id or f"owl-{args.mode}-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}-{uuid.uuid4().hex[:6]}"

    base_sub = "evidence" if args.mode == "official" else "preflight"
    run_dir = ROOT_DIR / "runs" / base_sub / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    if args.mode == "official":
        for fname in ("endurance-events.jsonl", "night-shift.log"):
            (ROOT_DIR / "runs" / fname).write_text("", encoding="utf-8")

    # Wait up to 45s for API health
    api_ready = False
    for _ in range(45):
        try:
            if httpx.get(f"{api_url}/health", timeout=2.0).status_code == 200:
                api_ready = True
                break
        except Exception:
            time.sleep(1.0)
    if not api_ready:
        raise RuntimeError(f"OWL API at {api_url} did not become healthy within 45s.")

    token = authenticate(api_url, email, password)
    headers = {"Authorization": f"Bearer {token}"}

    repo_resp = httpx.post(
        f"{api_url}/repositories",
        headers=headers,
        json={"name": f"endurance-{args.mode}", "local_path": args.repo_path, "permission_level": args.permission_level},
        timeout=15.0,
    )
    repo_resp.raise_for_status()
    repo_id = repo_resp.json()["id"]

    recorder = EnduranceRecorder(run_dir, run_id, args.mode, commit_sha, repo_id)

    stop_requested = False
    stop_signal_name = ""

    def _handle_signal(signum: int, _frame: object) -> None:
        nonlocal stop_requested, stop_signal_name
        stop_requested = True
        stop_signal_name = signal.Signals(signum).name

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    start_iso = utc_now()
    start_mono = time.monotonic()
    last_hb_mono = start_mono
    iteration = 0
    completed_count = 0
    failed_count = 0
    interrupted_count = 0
    restart_count = 0

    recorder.record(
        "endurance_started",
        {
            "duration_seconds": args.duration_seconds,
            "repo_id": repo_id,
            "repo_path": args.repo_path,
            "permission_level": args.permission_level,
            "pid": os.getpid(),
        },
    )

    while not stop_requested and (time.monotonic() - start_mono) < args.duration_seconds:
        iteration += 1
        runner_status = "unknown"
        try:
            health = httpx.get(f"{api_url}/health", timeout=5.0).json()
            runner_status = health.get("diagnostics", {}).get("runner", "unknown")
        except Exception as exc:
            runner_status = f"health_error:{type(exc).__name__}"

        if (time.monotonic() - last_hb_mono) >= args.heartbeat_seconds:
            recorder.record(
                "heartbeat",
                {
                    "iteration": iteration,
                    "runner_status": runner_status,
                    "elapsed_seconds": round(time.monotonic() - start_mono, 1),
                },
            )
            last_hb_mono = time.monotonic()

        try:
            create_resp = httpx.post(
                f"{api_url}/tasks",
                headers=headers,
                json={
                    "repository_id": repo_id,
                    "prompt": f"Endurance iteration {iteration}: inspect repository and verify quality.",
                    "permission_level": args.permission_level,
                    "require_approval_before_modify": False,
                },
                timeout=15.0,
            )
            if create_resp.status_code == 401:
                token = authenticate(api_url, email, password)
                headers = {"Authorization": f"Bearer {token}"}
                create_resp = httpx.post(
                    f"{api_url}/tasks",
                    headers=headers,
                    json={
                        "repository_id": repo_id,
                        "prompt": f"Endurance iteration {iteration}: inspect repository and verify quality.",
                        "permission_level": args.permission_level,
                        "require_approval_before_modify": False,
                    },
                    timeout=15.0,
                )
            create_resp.raise_for_status()
            tid = create_resp.json()["id"]

            start_resp = httpx.post(f"{api_url}/tasks/{tid}/start", headers=headers, timeout=10.0)
            start_resp.raise_for_status()
            recorder.record("task_started", {"iteration": iteration, "task_id": tid, "runner_status": runner_status})

            final_state = "UNKNOWN"
            ver_status = "NOT_RUN"
            stalled = True
            for _ in range(180):
                if stop_requested:
                    break
                if (time.monotonic() - last_hb_mono) >= args.heartbeat_seconds:
                    recorder.record(
                        "heartbeat",
                        {
                            "iteration": iteration,
                            "active_task_id": tid,
                            "runner_status": runner_status,
                            "elapsed_seconds": round(time.monotonic() - start_mono, 1),
                        },
                    )
                    last_hb_mono = time.monotonic()
                detail = httpx.get(f"{api_url}/tasks/{tid}", headers=headers, timeout=10.0).json()
                final_state = detail["state"]
                ver_status = detail["verification_status"]
                if final_state in ("COMPLETED", "PARTIALLY_COMPLETED", "FAILED", "CANCELLED"):
                    stalled = False
                    break
                time.sleep(2.0)

            if stop_requested:
                interrupted_count += 1
                recorder.record(
                    "task_interrupted",
                    {
                        "iteration": iteration,
                        "task_id": tid,
                        "last_state": final_state,
                        "signal": stop_signal_name,
                        "elapsed_seconds": round(time.monotonic() - start_mono, 1),
                    },
                )
                break

            if stalled or final_state in ("FAILED", "CANCELLED"):
                failed_count += 1
            else:
                completed_count += 1

            recorder.record(
                "task_finished",
                {
                    "iteration": iteration,
                    "task_id": tid,
                    "runner_status": runner_status,
                    "state": final_state,
                    "verification_status": ver_status,
                    "stalled": stalled,
                    "completed_total": completed_count,
                    "failed_total": failed_count,
                    "elapsed_seconds": round(time.monotonic() - start_mono, 1),
                },
            )
        except Exception as exc:
            failed_count += 1
            recorder.record(
                "iteration_error",
                {
                    "iteration": iteration,
                    "runner_status": runner_status,
                    "error": redact(f"{type(exc).__name__}: {exc}"),
                    "failed_total": failed_count,
                    "elapsed_seconds": round(time.monotonic() - start_mono, 1),
                },
            )

        sleep_until = min(time.monotonic() + args.interval_seconds, start_mono + args.duration_seconds)
        while not stop_requested and time.monotonic() < sleep_until:
            time.sleep(1.0)

    elapsed = round(time.monotonic() - start_mono, 1)
    end_iso = utc_now()

    if stop_requested:
        final_status = "INTERRUPTED"
        recorder.record(
            "endurance_interrupted",
            {"signal": stop_signal_name, "iterations": iteration, "elapsed_seconds": elapsed},
        )
    elif completed_count == 0 and failed_count > 0:
        final_status = "FAILED"
        recorder.record(
            "endurance_completed",
            {"iterations": iteration, "completed": completed_count, "failed": failed_count, "total_seconds": elapsed},
        )
    else:
        final_status = "COMPLETED"
        recorder.record(
            "endurance_completed",
            {"iterations": iteration, "completed": completed_count, "failed": failed_count, "total_seconds": elapsed},
        )

    summary = {
        "run_id": run_id,
        "mode": args.mode,
        "start_timestamp": start_iso,
        "end_timestamp": end_iso,
        "actual_elapsed_seconds": elapsed,
        "target_duration_seconds": args.duration_seconds,
        "commit_sha": commit_sha,
        "repository_id": repo_id,
        "agent_identifiers": ["planner", "investigator", "auditor", "supervisor"],
        "completed_task_count": completed_count,
        "failed_task_count": failed_count,
        "interrupted_task_count": interrupted_count,
        "restart_count": restart_count,
        "final_status": final_status,
    }
    recorder.write_summary(summary)
    print(json.dumps(summary, indent=2))
    return 0 if final_status == "COMPLETED" else 1


if __name__ == "__main__":
    raise SystemExit(main())
