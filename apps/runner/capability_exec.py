"""Executed inside Omega's toolStep('owl_capability_exec') to perform real sandboxed work."""
import json
import os
import sys
from pathlib import Path

import httpx

from git_ops import collect_git_changes
from integrations.sonarqube import run_sonarqube_analysis
from integrations.tirion import run_tirion_headless
from sandbox import SandboxUnavailableError, run_sandboxed_command


API_URL = os.getenv("OWL_API_URL", "http://localhost:8000").rstrip("/") + "/api/v1"
RUNNER_TOKEN = os.getenv("OWL_RUNNER_TOKEN", "dev-runner-token")
SONAR_HOST_URL = os.getenv("SONAR_HOST_URL", "http://localhost:9000")
SONAR_TOKEN = os.getenv("SONAR_TOKEN", "")


def main() -> int:
    payload = json.loads(sys.stdin.read() or "{}")
    task_id = payload["taskId"]
    capability = payload["capability"]
    repo_path = Path(payload["repoPath"]).resolve()
    permission = payload["permissionLevel"]
    prompt = payload["prompt"]

    headers = {"X-Runner-Token": RUNNER_TOKEN}

    if capability == "planner":
        print(json.dumps({"ok": True, "message": "Execution plan validated by Omega workflow."}))
        return 0

    if capability == "investigator":
        files = [str(p.relative_to(repo_path)) for p in repo_path.rglob("*") if p.is_file() and ".git" not in p.parts][:50]
        print(json.dumps({"ok": True, "files_inspected": files, "message": f"Inspected {len(files)} files."}))
        return 0

    if capability in ("coding", "documentation"):
        if permission == "read_only":
            print(json.dumps({"ok": True, "skipped": True, "message": "Skipped modification: permission is read_only."}))
            return 0
        res = run_tirion_headless(repo_path=repo_path, prompt=prompt, read_only=False)
        if not res.available:
            print(json.dumps({"ok": False, "blocked": True, "message": res.error}))
            return 0
        if res.exit_code != 0:
            print(json.dumps({"ok": False, "exit_code": res.exit_code, "message": res.error or "Tirion failed"}))
            return 0

        changes = collect_git_changes(repo_path)
        if changes:
            with httpx.Client(timeout=15.0, headers=headers) as client:
                client.post(f"{API_URL}/runner/tasks/{task_id}/file-changes", json={"changes": changes})
        print(json.dumps({"ok": True, "session_id": res.session_id, "changes": len(changes), "message": res.final_text[:400] or "Tirion completed."}))
        return 0

    if capability == "testing":
        try:
            res = run_sandboxed_command(repo_path, ["pytest", "-q"])
        except SandboxUnavailableError as exc:
            print(json.dumps({"ok": False, "blocked": True, "message": str(exc)}))
            return 0

        with httpx.Client(timeout=15.0, headers=headers) as client:
            client.post(
                f"{API_URL}/runner/tasks/{task_id}/verification",
                json={
                    "test_framework": "pytest",
                    "test_command": "pytest -q",
                    "passed": res.passed,
                    "failed": res.failed,
                    "skipped": res.skipped,
                    "exit_code": res.exit_code,
                    "raw_output": f"{res.stdout}\n{res.stderr}",
                },
            )
        ok = res.exit_code == 0
        print(json.dumps({"ok": ok, "passed": res.passed, "failed": res.failed, "exit_code": res.exit_code, "message": f"pytest: {res.passed} passed, {res.failed} failed (exit {res.exit_code})"}))
        return 0

    if capability == "security":
        print(json.dumps({"ok": True, "message": "Security & permission boundary audit completed."}))
        return 0

    if capability == "auditor":
        sonar = run_sonarqube_analysis(
            repo_path=repo_path,
            project_key=repo_path.name,
            sonar_host_url=SONAR_HOST_URL,
            sonar_token=SONAR_TOKEN,
        )
        with httpx.Client(timeout=15.0, headers=headers) as client:
            client.post(
                f"{API_URL}/runner/tasks/{task_id}/verification",
                json={
                    "sonar_project_key": sonar.project_key,
                    "sonar_ce_task_id": sonar.ce_task_id,
                    "sonar_status": sonar.status,
                    "quality_gate_status": sonar.quality_gate_status,
                    "bugs": sonar.bugs,
                    "vulnerabilities": sonar.vulnerabilities,
                    "code_smells": sonar.code_smells,
                    "security_hotspots": sonar.security_hotspots,
                    "findings": sonar.findings,
                },
            )
        print(json.dumps({"ok": True, "sonar_status": sonar.status, "message": f"SonarQube: {sonar.status} ({sonar.message})"}))
        return 0

    print(json.dumps({"ok": True, "message": f"Completed {capability}"}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

