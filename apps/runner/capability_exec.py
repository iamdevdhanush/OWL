"""Executed inside Omega's toolStep('owl_capability_exec') to perform real sandboxed work."""
import ast
import json
import os
import re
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

IGNORED_DIRS = {".git", "node_modules", "__pycache__", ".venv", ".next", "dist", ".scannerwork", ".pytest_cache"}
SECRET_REGEX = re.compile(r"(sk-[A-Za-z0-9\-_]{20,}|ghp_[A-Za-z0-9]{20,}|squ_[A-Za-z0-9]{20,})")


def _iter_repo_files(repo_path: Path, limit: int = 150) -> list[Path]:
    files: list[Path] = []
    for p in repo_path.rglob("*"):
        if not p.is_file():
            continue
        if any(part in IGNORED_DIRS for part in p.parts):
            continue
        files.append(p)
        if len(files) >= limit:
            break
    return files


def _investigate_repository(repo_path: Path) -> tuple[list[str], list[dict]]:
    files = _iter_repo_files(repo_path)
    rel_files = [str(p.relative_to(repo_path)) for p in files]
    findings: list[dict] = []

    for p in files:
        rel = str(p.relative_to(repo_path))
        if p.suffix == ".py":
            try:
                src = p.read_text(encoding="utf-8", errors="replace")
                tree = ast.parse(src, filename=rel)
                for node in ast.walk(tree):
                    if isinstance(node, ast.ExceptHandler) and node.type is None:
                        findings.append(
                            {
                                "severity": "MINOR",
                                "file": rel,
                                "line": node.lineno,
                                "description": "Bare except clause catches BaseException; catch specific exceptions.",
                            }
                        )
                    elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in ("eval", "exec"):
                        findings.append(
                            {
                                "severity": "MAJOR",
                                "file": rel,
                                "line": node.lineno,
                                "description": f"Use of dynamic `{node.func.id}()` introduces code-injection risk.",
                            }
                        )
            except SyntaxError as exc:
                findings.append(
                    {
                        "severity": "BLOCKER",
                        "file": rel,
                        "line": exc.lineno or 1,
                        "description": f"Python syntax error: {exc.msg}",
                    }
                )

    return rel_files, findings


def _run_security_scan(repo_path: Path) -> list[dict]:
    issues: list[dict] = []
    for p in _iter_repo_files(repo_path):
        rel = str(p.relative_to(repo_path))
        if p.name == ".env":
            issues.append(
                {
                    "severity": "CRITICAL",
                    "file": rel,
                    "line": 1,
                    "description": "Unignored or present .env file inside target repository workspace.",
                }
            )
            continue
        if p.suffix in (".py", ".ts", ".tsx", ".js", ".mjs"):
            text = p.read_text(encoding="utf-8", errors="replace")
            for idx, line in enumerate(text.splitlines(), start=1):
                if SECRET_REGEX.search(line):
                    issues.append(
                        {
                            "severity": "BLOCKER",
                            "file": rel,
                            "line": idx,
                            "description": "Potential hardcoded token/secret pattern detected.",
                        }
                    )
                if "shell=True" in line:
                    issues.append(
                        {
                            "severity": "MAJOR",
                            "file": rel,
                            "line": idx,
                            "description": "Subprocess invoked with shell=True.",
                        }
                    )
    return issues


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

    if capability == "investigator":
        rel_files, findings = _investigate_repository(repo_path)
        has_tests = any("test" in f.lower() for f in rel_files)
        if not has_tests:
            findings.append(
                {
                    "severity": "MINOR",
                    "file": ".",
                    "line": None,
                    "description": "No automated test files discovered in repository.",
                }
            )
        print(
            json.dumps(
                {
                    "ok": True,
                    "files_inspected": rel_files[:50],
                    "findings": findings[:25],
                    "prior": prior,
                    "message": f"Inspected {len(rel_files)} files; discovered {len(findings)} static/structural finding(s).",
                }
            )
        )
        return 0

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

        prior_findings = _extract_findings(prior)
        severity_rank = {"BLOCKER": 4, "CRITICAL": 3, "MAJOR": 2, "MINOR": 1, "INFO": 0}
        ranked = sorted(prior_findings, key=lambda f: severity_rank.get(str(f.get("severity", "INFO")).upper(), 0), reverse=True)
        top_finding = ranked[0] if ranked else None
        plan_msg = (
            f"Prioritized {len(ranked)} finding(s); top target: {top_finding.get('file')}:{top_finding.get('line')} ({top_finding.get('severity')})."
            if top_finding
            else "Execution plan validated by Omega coordinator; ready for targeted inspection and verification."
        )
        print(json.dumps({"ok": True, "selected_finding": top_finding, "findings": ranked[:10], "message": plan_msg}))
        return 0

    if capability == "security":
        sec_findings = _run_security_scan(repo_path)
        critical = [f for f in sec_findings if f["severity"] in ("BLOCKER", "CRITICAL")]
        print(
            json.dumps(
                {
                    "ok": len(critical) == 0,
                    "findings": sec_findings[:20],
                    "message": (
                        f"Security hygiene scan found {len(sec_findings)} issue(s) ({len(critical)} critical/blocker)."
                        if sec_findings
                        else "Security hygiene scan passed with 0 secret/shell-injection findings."
                    ),
                }
            )
        )
        return 0

    if capability in ("coding", "documentation"):
        if permission == "read_only":
            print(json.dumps({"ok": True, "skipped": True, "message": "Skipped modification: permission is read_only."}))
            return 0

        effective_prompt = prompt
        selected_issue = _extract_selected_issue(prior)
        selected_finding = _extract_selected_finding(prior)
        if selected_issue:
            effective_prompt = (
                f"Investigate the target file first before editing, then apply a minimal, focused fix for SonarQube issue "
                f"{selected_issue.get('key')} ({selected_issue.get('rule')} - {selected_issue.get('rule_name')}): "
                f"'{selected_issue.get('message')}' at {selected_issue.get('component')}:{selected_issue.get('line')}. "
                f"Do not make unrelated changes."
            )
        elif selected_finding:
            effective_prompt = (
                f"{prompt}\n\nOmega Investigation context — highest-priority finding: "
                f"[{selected_finding.get('severity')}] {selected_finding.get('file')}:{selected_finding.get('line')} "
                f"- {selected_finding.get('description')}. Inspect the repository and apply a minimal, safe fix."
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
        print(
            json.dumps(
                {
                    "ok": True,
                    "session_id": res.session_id,
                    "changes": len(changes),
                    "selected_issue": selected_issue,
                    "message": res.final_text[:400] or "Tirion completed.",
                }
            )
        )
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
        print(
            json.dumps(
                {
                    "ok": ok,
                    "passed": res.passed,
                    "failed": res.failed,
                    "exit_code": res.exit_code,
                    "message": f"pytest: {res.passed} passed, {res.failed} failed (exit {res.exit_code})",
                }
            )
        )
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
            sonar_token=os.getenv("SONARCLOUD_TOKEN", "") if sonarcloud_project else SONAR_TOKEN,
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


def _extract_selected_finding(obj: dict) -> dict | None:
    if not isinstance(obj, dict):
        return None
    if "selected_finding" in obj and isinstance(obj["selected_finding"], dict):
        return obj["selected_finding"]
    for val in obj.values():
        if isinstance(val, dict):
            found = _extract_selected_finding(val)
            if found:
                return found
    return None


def _extract_findings(obj: dict) -> list[dict]:
    if not isinstance(obj, dict):
        return []
    collected: list[dict] = []
    if isinstance(obj.get("findings"), list):
        collected.extend(obj["findings"])
    for val in obj.values():
        if isinstance(val, dict):
            collected.extend(_extract_findings(val))
    return collected


if __name__ == "__main__":
    raise SystemExit(main())
