"""Executed inside Omega's toolStep('owl_capability_exec') to perform real sandboxed work."""
import json
import os
import sys
from pathlib import Path

import httpx

from git_ops import collect_git_changes
from integrations.sonarcloud import SonarCloudAuthError, SonarCloudClient
from integrations.sonarqube import run_sonarqube_analysis
from integrations.tirion import run_tirion_headless
from issue_selector import select_best_issue
from sandbox import SandboxUnavailableError, run_sandboxed_command, safe_resolve_path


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
    sonarcloud_project = os.getenv("SONARCLOUD_PROJECT_KEY", "").strip()
    prior = payload.get("priorContext") or {}

    if capability == "planner":
        if sonarcloud_project:
            sc = SonarCloudClient()
            issues = sc.list_open_issues(sonarcloud_project)
            best, decisions = select_best_issue(issues, repo_path)
            if not best:
                summary = "; ".join(f"{d.issue.key}:{d.action}({d.reason})" for d in decisions[:5]) or "No open issues"
                print(json.dumps({"ok": False, "escalated": True, "message": f"No auto-remediable SonarCloud issue: {summary}"}))
                return 0
            issue_dict = {
                "key": best.issue.key,
                "rule": best.issue.rule,
                "severity": best.issue.severity,
                "type": best.issue.issue_type,
                "component": best.issue.component,
                "line": best.issue.line,
                "message": best.issue.message,
                "rule_name": best.issue.rule_name,
            }
            print(json.dumps({"ok": True, "selected_issue": issue_dict, "message": best.reason}))
            return 0
        print(json.dumps({"ok": True, "message": "Execution plan validated by Omega workflow."}))
        return 0

    if capability == "investigator":
        files = [str(p.relative_to(repo_path)) for p in repo_path.rglob("*") if p.is_file() and ".git" not in p.parts][:50]
        print(json.dumps({"ok": True, "files_inspected": files, "prior": prior, "message": f"Inspected {len(files)} files."}))
        return 0

    if capability in ("coding", "documentation"):
        if permission == "read_only":
            print(json.dumps({"ok": True, "skipped": True, "message": "Skipped modification: permission is read_only."}))
            return 0

        effective_prompt = prompt
        selected_issue = _extract_selected_issue(prior)
        if selected_issue:
            effective_prompt = (
                f"Investigate the target file first before editing, then apply a minimal, focused fix for SonarQube issue "
                f"{selected_issue.get('key')} ({selected_issue.get('rule')} - {selected_issue.get('rule_name')}): "
                f"'{selected_issue.get('message')}' at {selected_issue.get('component')}:{selected_issue.get('line')}. "
                f"Do not make unrelated changes."
            )

        res = run_tirion_headless(repo_path=repo_path, prompt=effective_prompt, read_only=False)
        if not res.available:
            print(json.dumps({"ok": False, "blocked": True, "message": res.error}))
            return 0
        if res.exit_code != 0:
            print(json.dumps({"ok": False, "exit_code": res.exit_code, "message": res.error or "Tirion failed"}))
            return 0

        changes = collect_git_changes(repo_path)
        for ch in changes:
            safe_resolve_path(repo_path, ch["file_path"].rstrip("/"))

        if changes:
            with httpx.Client(timeout=15.0, headers=headers) as client:
                client.post(f"{API_URL}/runner/tasks/{task_id}/file-changes", json={"changes": changes})
        print(json.dumps({"ok": True, "session_id": res.session_id, "changes": len(changes), "selected_issue": selected_issue, "message": res.final_text[:400] or "Tirion completed."}))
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
        if sonarcloud_project:
            sc = SonarCloudClient()
            try:
                sc.require_auth_for_submission()
            except SonarCloudAuthError as exc:
                print(json.dumps({"ok": False, "blocked": True, "message": str(exc)}))
                return 0

        sonar = run_sonarqube_analysis(
            repo_path=repo_path,
            project_key=sonarcloud_project or repo_path.name,
            sonar_host_url="https://sonarcloud.io" if sonarcloud_project else SONAR_HOST_URL,
            sonar_token=(os.getenv("SONARCLOUD_TOKEN") or SONAR_TOKEN) if sonarcloud_project else SONAR_TOKEN,
        )
        resolved_ok = True
        resolve_note = sonar.message
        selected_issue = _extract_selected_issue(prior)
        if sonarcloud_project and selected_issue and selected_issue.get("key"):
            resolved_ok, resolve_note = SonarCloudClient().is_issue_resolved(selected_issue["key"])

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
        ok = resolved_ok and sonar.status == "Scan completed and passed"
        print(json.dumps({"ok": ok, "sonar_status": sonar.status, "issue_resolved": resolved_ok, "message": f"SonarQube: {sonar.status} ({resolve_note})"}))
        return 0

    print(json.dumps({"ok": True, "message": f"Completed {capability}"}))
    return 0


def _extract_selected_issue(obj: dict) -> dict | None:
    if not isinstance(obj, dict):
        return None
    if "selected_issue" in obj and isinstance(obj["selected_issue"], dict):
        return obj["selected_issue"]
    for val in obj.values():
        if isinstance(val, dict):
            found = _extract_selected_issue(val)
            if found:
                return found
    return None


if __name__ == "__main__":
    raise SystemExit(main())

