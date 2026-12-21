import base64
import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

import httpx

from git_ops import prepare_task_branch
from integrations.tirion import is_tirion_available
from sandbox import is_docker_sandbox_ready


API_URL = os.getenv("OWL_API_URL", "http://localhost:8000").rstrip("/") + "/api/v1"
RUNNER_NAME = os.getenv("OWL_RUNNER_NAME", "local-runner-1")
RUNNER_TOKEN = os.getenv("OWL_RUNNER_TOKEN", "dev-runner-token")
OMEGA_RUNTIME_DIR = Path(__file__).parent / "omega-runtime"
CAPABILITY_EXEC_PATH = Path(__file__).parent / "capability_exec.py"


def _headers() -> dict[str, str]:
    return {"X-Runner-Token": RUNNER_TOKEN}


def register_runner(client: httpx.Client) -> None:
    docker_ok, docker_msg = is_docker_sandbox_ready()
    diagnostics = {
        "node": bool(shutil.which("node")),
        "omega_dist": (OMEGA_RUNTIME_DIR / "dist" / "index.js").exists(),
        "tirion": is_tirion_available(),
        "sonar_scanner": bool(shutil.which("sonar-scanner")),
        "docker": docker_ok,
        "docker_detail": docker_msg,
    }
    client.post(
        f"{API_URL}/runner/register",
        json={
            "name": RUNNER_NAME,
            "mode": "local",
            "sandbox_mode": "docker" if docker_ok else "blocked",
            "capabilities": {
                "planner": True,
                "investigator": True,
                "coding": diagnostics["tirion"],
                "testing": docker_ok,
                "security": True,
                "documentation": diagnostics["tirion"],
                "auditor": True,
            },
            "diagnostics": diagnostics,
        },
    )


def post_event(
    client: httpx.Client,
    task_id: str,
    event_type: str,
    message: str,
    capability: str = "supervisor",
    payload: dict[str, Any] | None = None,
    step_key: str | None = None,
    step_status: str | None = None,
    step_output: dict[str, Any] | None = None,
    task_state: str | None = None,
    verification_status: str | None = None,
) -> None:
    client.post(
        f"{API_URL}/runner/tasks/{task_id}/events",
        json={
            "event_type": event_type,
            "capability": capability,
            "message": message,
            "payload": payload or {},
            "step_key": step_key,
            "step_status": step_status,
            "step_output": step_output,
            "task_state": task_state,
            "verification_status": verification_status,
        },
    )


def post_checkpoint(
    client: httpx.Client,
    task_id: str,
    workflow_id: str,
    state: str,
    completed_steps: list[str],
    pending_steps: list[str],
    active_capability: str = "",
    git_ref: str = "",
) -> None:
    client.post(
        f"{API_URL}/runner/tasks/{task_id}/checkpoints",
        json={
            "workflow_id": workflow_id,
            "state": state,
            "completed_steps": completed_steps,
            "pending_steps": pending_steps,
            "active_capability": active_capability,
            "git_ref": git_ref,
        },
    )


def _heartbeat_loop(task_id: str, stop_event: threading.Event) -> None:
    with httpx.Client(timeout=10.0, headers=_headers()) as hb_client:
        while not stop_event.wait(10.0):
            try:
                hb_client.post(
                    f"{API_URL}/runner/tasks/{task_id}/heartbeat",
                    params={"runner_name": RUNNER_NAME},
                )
            except Exception:
                pass


CAPABILITY_STAGE_MAP = {
    "investigator": "INVESTIGATING",
    "planner": "PLANNING",
    "coding": "EXECUTING",
    "documentation": "EXECUTING",
    "security": "EXECUTING",
    "testing": "TESTING",
    "auditor": "VERIFYING",
}


def run_task(client: httpx.Client, task: dict[str, Any]) -> None:
    task_id = task["id"]
    repo_path = Path(task["repository"]["local_path"]).resolve()
    if not repo_path.exists():
        post_event(
            client,
            task_id,
            "task_failed",
            f"Repository path does not exist: {repo_path}",
            task_state="FAILED",
            verification_status="BLOCKED",
        )
        return

    omega_entry = OMEGA_RUNTIME_DIR / "dist" / "index.js"
    if not omega_entry.exists() or not shutil.which("node"):
        post_event(
            client,
            task_id,
            "task_blocked",
            "Omega TypeScript runtime is not built (missing apps/runner/omega-runtime/dist/index.js).",
            task_state="FAILED",
            verification_status="BLOCKED",
        )
        return

    read_only = task["permission_level"] == "read_only"
    git_ctx = prepare_task_branch(repo_path, task_id, read_only=read_only)
    if git_ctx.is_git_repo:
        client.post(
            f"{API_URL}/runner/tasks/{task_id}/file-changes",
            json={
                "base_commit_sha": git_ctx.base_commit_sha,
                "working_branch": git_ctx.working_branch,
                "changes": [],
            },
        )

    approvals = task.get("approvals", [])
    approved_keys = {
        f"approve_{a['action_type']}": {"approved": True}
        for a in approvals
        if a["status"] == "APPROVED"
    }
    require_approval = bool(task.get("require_approval_before_modify", True)) and not read_only

    steps = []
    for s in task["steps"]:
        needs_gate = require_approval and s["capability"] in ("coding", "documentation")
        steps.append({**s, "requires_approval": needs_gate})

    store_path = str(OMEGA_RUNTIME_DIR / ".omega_runs" / f"owl-{task_id}.json")
    is_resume = bool(approved_keys) or bool(task.get("is_recovery"))

    stop_hb = threading.Event()
    hb_thread = threading.Thread(target=_heartbeat_loop, args=(task_id, stop_hb), daemon=True)
    hb_thread.start()

    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as tmp:
        json.dump(
            {
                "task_id": task_id,
                "run_id": f"owl-{task_id}",
                "prompt": task["prompt"],
                "repo_path": str(repo_path),
                "permission_level": task["permission_level"],
                "steps": steps,
                "completed_steps": task.get("latest_checkpoint", {}).get("completed_steps", []),
                "store_path": store_path,
                "capability_executor": str(CAPABILITY_EXEC_PATH),
                "resume": is_resume,
                "resume_values": approved_keys,
            },
            tmp,
        )
        tmp_path = tmp.name

    try:
        env = os.environ.copy()
        env["OWL_API_URL"] = API_URL.removesuffix("/api/v1")
        env["OWL_RUNNER_TOKEN"] = RUNNER_TOKEN
        if not env.get("OMEGA_STORE_KEY"):
            env["OMEGA_STORE_KEY"] = base64.b64encode(hashlib.sha256(RUNNER_TOKEN.encode("utf-8")).digest()).decode("ascii")

        proc = subprocess.Popen(
            ["node", str(omega_entry), tmp_path],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            env=env,
        )
        assert proc.stdout is not None
        blocked = False
        tests_failed = False
        tests_passed = False
        coding_failed = False
        sonar_passed = False
        sonar_failed = False
        omega_status = "failed"
        waiting_step_key = ""

        for line in proc.stdout:
            line = line.strip()
            if not line:
                continue
            ev = json.loads(line)
            ev_type = ev.get("type")

            if ev_type == "omega_initialized":
                post_event(client, task_id, "omega_initialized", f"Omega AgentWorkflowRunner started ({ev.get('node_count')} nodes).")
            elif ev_type == "step_started":
                stage_state = CAPABILITY_STAGE_MAP.get(ev["capability"], "RUNNING")
                post_event(
                    client,
                    task_id,
                    "step_started",
                    f"Running {ev['capability']}...",
                    capability=ev["capability"],
                    step_key=ev["step_key"],
                    step_status="RUNNING",
                    task_state=stage_state,
                )
            elif ev_type == "step_completed":
                res = ev.get("result", {})
                if ev["capability"] == "testing" and not res.get("skipped"):
                    tests_passed = True
                if ev["capability"] == "auditor":
                    if res.get("sonar_status") == "Scan completed and passed":
                        sonar_passed = True
                    else:
                        sonar_failed = True
                post_event(client, task_id, "step_completed", res.get("message", "Completed"), capability=ev["capability"], step_key=ev["step_key"], step_status="COMPLETED", step_output=res)
            elif ev_type == "step_failed":
                res = ev.get("result", {})
                if res.get("blocked"):
                    blocked = True
                if ev["capability"] == "testing":
                    tests_failed = True
                if ev["capability"] == "auditor":
                    sonar_failed = True
                if ev["capability"] in ("coding", "documentation", "investigator"):
                    coding_failed = True
                post_event(client, task_id, "step_failed", res.get("message", "Step failed"), capability=ev["capability"], step_key=ev["step_key"], step_status="FAILED", step_output=res)
            elif ev_type == "omega_checkpoint":
                post_checkpoint(
                    client,
                    task_id=task_id,
                    workflow_id=ev["workflow_id"],
                    state="RUNNING",
                    completed_steps=[],
                    pending_steps=[],
                    git_ref=git_ctx.working_branch,
                )
            elif ev_type == "omega_finished":
                omega_status = ev.get("status", "failed")
                if omega_status == "waiting":
                    waiting_info = (ev.get("output") or {}).get("waiting", {})
                    waiting_step_key = str(waiting_info.get("resumeKey", "")).removeprefix("approve_")
            elif ev_type == "omega_error":
                post_event(client, task_id, "task_failed", ev.get("error", "Omega runtime error"), task_state="FAILED", verification_status="BLOCKED")
                return

        max_dur = max(30, int(task.get("max_duration_seconds") or 21600))
        try:
            proc.wait(timeout=max_dur)
        except subprocess.TimeoutExpired:
            proc.kill()
            post_event(
                client,
                task_id,
                "task_interrupted",
                f"Overnight job exceeded max_duration_seconds={max_dur}s and was stopped safely.",
                task_state="INTERRUPTED",
                verification_status="NOT_RUN",
            )
            return

        if omega_status == "waiting":
            client.post(
                f"{API_URL}/runner/tasks/{task_id}/approvals",
                json={
                    "action_type": waiting_step_key or "coding",
                    "description": f"Approve {waiting_step_key or 'code modification'} on branch {git_ctx.working_branch or task['working_branch']}",
                    "resume_key": f"approve_{waiting_step_key}",
                },
            )
            return

        if blocked:
            post_event(client, task_id, "task_blocked", "Execution blocked by missing mandatory sandbox or tool dependency.", task_state="BLOCKED", verification_status="BLOCKED")
        elif coding_failed:
            post_event(client, task_id, "task_failed", "Execution failed during investigation or implementation.", task_state="FAILED", verification_status="FAILED")
        elif tests_failed or sonar_failed:
            post_event(client, task_id, "task_completed", "Workflow completed with verification failures.", task_state="PARTIALLY_COMPLETED", verification_status="FAILED")
        elif omega_status == "succeeded":
            ver_status = "VERIFIED" if (sonar_passed or tests_passed) else "NOT_RUN"
            msg = "Omega workflow completed and verified." if ver_status == "VERIFIED" else "Omega workflow completed (no automated tests or SonarQube scan executed)."
            post_event(client, task_id, "task_completed", msg, task_state="COMPLETED", verification_status=ver_status)
        else:
            post_event(client, task_id, "task_failed", f"Omega workflow ended with status: {omega_status}", task_state="FAILED", verification_status="FAILED")
    finally:
        stop_hb.set()
        hb_thread.join(timeout=2.0)
        Path(tmp_path).unlink(missing_ok=True)


def main() -> None:
    print(f"[OWL Runner] Starting {RUNNER_NAME} -> {API_URL}")
    with httpx.Client(timeout=20.0, headers=_headers()) as client:
        register_runner(client)
        while True:
            try:
                resp = client.get(f"{API_URL}/runner/next-task", params={"runner_name": RUNNER_NAME})
                if resp.status_code == 200:
                    task = resp.json().get("task")
                    if task:
                        run_task(client, task)
                        register_runner(client)
                        continue
            except Exception as exc:
                print(f"[OWL Runner] Poll error: {exc}")
            time.sleep(2.0)


if __name__ == "__main__":
    main()
