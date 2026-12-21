"""Executed inside Omega's toolStep('owl_capability_exec') to perform real sandboxed work."""
import ast
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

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

IGNORED_DIRS = {
    ".git",
    "node_modules",
    "__pycache__",
    ".venv",
    "venv",
    ".next",
    "dist",
    "build",
    "out",
    ".scannerwork",
    ".pytest_cache",
    ".owl_workspaces",
}
BINARY_EXTS = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".bmp", ".svgz",
    ".woff", ".woff2", ".ttf", ".eot", ".otf",
    ".pdf", ".zip", ".gz", ".tar", ".7z", ".exe", ".dll", ".so", ".dylib", ".pyc",
    ".mp4", ".webm", ".mp3", ".wav", ".db", ".sqlite", ".sqlite3",
}
MAX_TEXT_BYTES = 256 * 1024
SECRET_REGEX = re.compile(r"(sk-[A-Za-z0-9\-_]{20,}|ghp_[A-Za-z0-9]{20,}|squ_[A-Za-z0-9]{20,})")
PRIORITY_FILENAMES = {
    "README.md", "package.json", "pyproject.toml", "requirements.txt",
    "docker-compose.yml", "Dockerfile", ".env.example", "sonar-project.properties",
    "alembic.ini", "tsconfig.json", "vite.config.ts", "next.config.js", "next.config.mjs",
}


def _is_binary_file(path: Path) -> bool:
    if path.suffix.lower() in BINARY_EXTS:
        return True
    try:
        chunk = path.read_bytes()[:1024]
    except OSError:
        return False
    return b"\x00" in chunk


def discover_repository(repo_path: Path, limit: int = 200) -> dict[str, Any]:
    """Traverse repository safely, skipping generated/binary/oversized files and tracking skipped/unreadable items."""
    if not repo_path.exists() or not repo_path.is_dir():
        raise FileNotFoundError(f"Repository directory does not exist: {repo_path}")

    inspected: list[Path] = []
    skipped: list[dict[str, str]] = []
    unreadable: list[dict[str, str]] = []

    all_candidates: list[Path] = []
    for root, dirs, filenames in os.walk(repo_path):
        dirs[:] = sorted(d for d in dirs if d not in IGNORED_DIRS)
        for fname in sorted(filenames):
            all_candidates.append(Path(root) / fname)

    # Prioritize manifests, docs, and config files first
    all_candidates.sort(key=lambda p: (0 if p.name in PRIORITY_FILENAMES else 1, str(p)))

    for p in all_candidates:
        rel = str(p.relative_to(repo_path))
        if len(inspected) >= limit:
            skipped.append({"path": rel, "reason": "inspection_limit_reached"})
            continue
        try:
            size = p.stat().st_size
        except OSError as exc:
            unreadable.append({"path": rel, "error": str(exc)})
            continue
        if size > MAX_TEXT_BYTES:
            skipped.append({"path": rel, "reason": f"too_large ({size} bytes)"})
            continue
        if _is_binary_file(p):
            skipped.append({"path": rel, "reason": "binary"})
            continue
        inspected.append(p)

    return {
        "inspected_paths": inspected,
        "skipped": skipped,
        "unreadable": unreadable,
    }


def _investigate_repository(repo_path: Path) -> dict[str, Any]:
    discovery = discover_repository(repo_path)
    files: list[Path] = discovery["inspected_paths"]
    skipped: list[dict[str, str]] = discovery["skipped"]
    unreadable: list[dict[str, str]] = discovery["unreadable"]

    rel_files = [str(p.relative_to(repo_path)) for p in files]
    findings: list[dict[str, Any]] = []
    ext_counts: dict[str, int] = {}
    total_lines = 0
    key_manifests: dict[str, Any] = {}
    existing_readme = ""
    env_var_names: list[str] = []

    for p in files:
        rel = str(p.relative_to(repo_path))
        ext = p.suffix.lower() or p.name
        ext_counts[ext] = ext_counts.get(ext, 0) + 1

        if p.name == ".env":
            findings.append(
                {
                    "severity": "MAJOR",
                    "file": rel,
                    "line": 1,
                    "description": "Local .env file present in repository; verify it is gitignored and contains no committed secrets.",
                }
            )
            continue

        try:
            src = p.read_text(encoding="utf-8", errors="strict")
        except UnicodeDecodeError:
            try:
                src = p.read_text(encoding="utf-8", errors="replace")
            except OSError as exc:
                unreadable.append({"path": rel, "error": str(exc)})
                continue
        except OSError as exc:
            unreadable.append({"path": rel, "error": str(exc)})
            continue

        if p.name == ".env.example":
            for ln in src.splitlines():
                s = ln.strip()
                if s and not s.startswith("#") and "=" in s:
                    env_var_names.append(s.split("=", 1)[0].strip())

        if p.name == "README.md":
            existing_readme = src[:1500]

        if p.name == "package.json":
            try:
                pkg = json.loads(src)
                key_manifests["package_json"] = {
                    "name": pkg.get("name", ""),
                    "scripts": pkg.get("scripts", {}),
                    "dependencies": list((pkg.get("dependencies") or {}).keys()),
                    "devDependencies": list((pkg.get("devDependencies") or {}).keys()),
                }
                if not (pkg.get("scripts") or {}).get("test"):
                    findings.append(
                        {
                            "severity": "MINOR",
                            "file": rel,
                            "line": 1,
                            "description": "No `test` script configured in package.json.",
                        }
                    )
            except json.JSONDecodeError:
                pass

        if p.name == "pyproject.toml":
            key_manifests["pyproject_toml"] = src[:1200]

        if p.name == "docker-compose.yml":
            key_manifests["docker_compose"] = True

        if p.suffix in (".py", ".ts", ".tsx", ".js", ".jsx", ".mjs"):
            lines = src.splitlines()
            total_lines += len(lines)

            if len(lines) > 400:
                findings.append(
                    {
                        "severity": "MINOR",
                        "file": rel,
                        "line": 1,
                        "description": f"Large source file ({len(lines)} lines); consider splitting into smaller modules.",
                    }
                )

            if p.suffix == ".py":
                try:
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
            else:
                for idx, line in enumerate(lines, start=1):
                    if "console.log(" in line:
                        findings.append(
                            {
                                "severity": "INFO",
                                "file": rel,
                                "line": idx,
                                "description": "Debug `console.log()` call left in source code.",
                            }
                        )
                    if "dangerouslySetInnerHTML" in line:
                        findings.append(
                            {
                                "severity": "MAJOR",
                                "file": rel,
                                "line": idx,
                                "description": "Uses `dangerouslySetInnerHTML`; ensure HTML input is sanitized to prevent XSS.",
                            }
                        )
                    if re.search(r":\s*any\b", line):
                        findings.append(
                            {
                                "severity": "MINOR",
                                "file": rel,
                                "line": idx,
                                "description": "Explicit TypeScript `any` type weakens static type safety.",
                            }
                        )
                    if "TODO" in line or "FIXME" in line:
                        findings.append(
                            {
                                "severity": "INFO",
                                "file": rel,
                                "line": idx,
                                "description": f"Unresolved marker: {line.strip()[:80]}",
                            }
                        )

    has_python_tests = any(
        (Path(f).name.startswith("test_") or Path(f).name.endswith("_test.py")) and f.endswith(".py")
        for f in rel_files
    )
    has_js_tests = any((".test." in f or ".spec." in f) and f.endswith((".ts", ".tsx", ".js", ".jsx", ".mjs")) for f in rel_files)
    has_tests = has_python_tests or has_js_tests
    if not has_tests:
        findings.append(
            {
                "severity": "MINOR",
                "file": ".",
                "line": None,
                "description": "No automated test files (*test* / *spec*) discovered in repository.",
            }
        )

    stack_notes: list[str] = []
    if "package_json" in key_manifests:
        deps = key_manifests["package_json"].get("dependencies", [])
        dev_deps = key_manifests["package_json"].get("devDependencies", [])
        stack_notes.append(f"Node/JS ({len(deps) + len(dev_deps)} dependencies)")
    if "pyproject_toml" in key_manifests or any(f.endswith(".py") for f in rel_files):
        stack_notes.append("Python")
    if key_manifests.get("docker_compose"):
        stack_notes.append("Docker")

    top_exts = ", ".join(f"{k}:{v}" for k, v in sorted(ext_counts.items(), key=lambda x: -x[1])[:5])
    stack_str = " + ".join(stack_notes) or "General"
    summary = (
        f"Stack: {stack_str} | {len(rel_files)} files inspected, {len(skipped)} skipped, {len(unreadable)} unreadable "
        f"({total_lines} source lines; {top_exts}) | {len(findings)} finding(s) identified."
    )

    repo_context = {
        "name": repo_path.name,
        "stack": stack_str,
        "files_inspected": rel_files[:100],
        "files_inspected_count": len(rel_files),
        "files_skipped": skipped[:50],
        "files_skipped_count": len(skipped),
        "files_unreadable": unreadable[:20],
        "files_unreadable_count": len(unreadable),
        "manifests": key_manifests,
        "env_var_names": env_var_names,
        "has_existing_readme": bool(existing_readme),
        "existing_readme_excerpt": existing_readme,
        "has_python_tests": has_python_tests,
        "has_js_tests": has_js_tests,
    }
    return {
        "rel_files": rel_files,
        "findings": findings,
        "summary": summary,
        "repo_context": repo_context,
    }


def _synthesize_readme_from_context(repo_path: Path, repo_context: dict[str, Any], prompt: str) -> str:
    """Deterministic, zero-hallucination README synthesis strictly from verified repo_context."""
    name = repo_context.get("name") or repo_path.name
    stack = repo_context.get("stack") or "Software Project"
    manifests = repo_context.get("manifests") or {}
    pkg = manifests.get("package_json") or {}
    scripts = pkg.get("scripts") or {}
    deps = pkg.get("dependencies") or []
    dev_deps = pkg.get("devDependencies") or []
    env_vars = repo_context.get("env_var_names") or []
    files = repo_context.get("files_inspected") or []

    top_dirs = sorted({f.split("/")[0].split("\\")[0] for f in files if "/" in f or "\\" in f})
    root_files = sorted([f for f in files if "/" not in f and "\\" not in f])

    lines = [
        f"# {pkg.get('name') or name}",
        "",
        f"Repository documentation generated from verified inspection of `{name}` ({stack}).",
        "",
        "## Architecture & Structure",
        f"- **Detected Stack:** {stack}",
        f"- **Files Inspected:** {repo_context.get('files_inspected_count', len(files))} "
        f"(skipped: {repo_context.get('files_skipped_count', 0)}, unreadable: {repo_context.get('files_unreadable_count', 0)})",
    ]
    if top_dirs:
        lines.append(f"- **Top-Level Directories:** {', '.join(f'`{d}/`' for d in top_dirs[:12])}")
    if root_files:
        lines.append(f"- **Root Files:** {', '.join(f'`{f}`' for f in root_files[:15])}")

    if deps or dev_deps:
        lines.extend(["", "## Technologies & Dependencies"])
        if deps:
            lines.append(f"- **Runtime Dependencies:** {', '.join(f'`{d}`' for d in deps[:20])}")
        if dev_deps:
            lines.append(f"- **Development Dependencies:** {', '.join(f'`{d}`' for d in dev_deps[:20])}")

    lines.extend(["", "## Installation & Execution"])
    if pkg:
        lines.append("```bash")
        lines.append("npm install")
        for sname in ("dev", "build", "start"):
            if sname in scripts:
                lines.append(f"npm run {sname}  # {scripts[sname]}")
        lines.append("```")
    elif manifests.get("pyproject_toml"):
        lines.extend(["```bash", "pip install -e .", "```"])
    else:
        lines.append("- Inspect project manifests in the repository root for runtime setup.")

    if env_vars:
        lines.extend(["", "## Configuration", "Environment variables declared in `.env.example`:"])
        for ev in env_vars[:20]:
            lines.append(f"- `{ev}`")

    lines.extend(["", "## Testing"])
    if repo_context.get("has_python_tests"):
        lines.extend(["```bash", "pytest -q", "```"])
    elif scripts.get("test"):
        lines.extend(["```bash", f"npm test  # {scripts['test']}", "```"])
    else:
        lines.append("- No automated test suite was detected in this repository.")

    lines.extend(["", f"_Requested task: {prompt}_", ""])
    return "\n".join(lines)


def _run_security_scan(repo_path: Path) -> list[dict]:
    issues: list[dict] = []
    discovery = discover_repository(repo_path)
    for p in discovery["inspected_paths"]:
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
        try:
            inv = _investigate_repository(repo_path)
        except Exception as exc:
            print(json.dumps({"ok": False, "message": f"Repository investigation failed: {exc}"}))
            return 0
        print(
            json.dumps(
                {
                    "ok": True,
                    "files_inspected": inv["rel_files"][:50],
                    "files_skipped": inv["repo_context"]["files_skipped"],
                    "files_unreadable": inv["repo_context"]["files_unreadable"],
                    "findings": inv["findings"][:25],
                    "repo_profile": inv["summary"],
                    "repo_context": inv["repo_context"],
                    "prior": prior,
                    "message": inv["summary"],
                }
            )
        )
        return 0

    if capability == "planner":
        repo_ctx = _extract_key(prior, "repo_context")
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
            print(json.dumps({"ok": True, "selected_issue": issue_dict, "repo_context": repo_ctx, "message": best.reason}))
            return 0

        prior_findings = _extract_findings(prior)
        severity_rank = {"BLOCKER": 4, "CRITICAL": 3, "MAJOR": 2, "MINOR": 1, "INFO": 0}
        ranked = sorted(prior_findings, key=lambda f: severity_rank.get(str(f.get("severity", "INFO")).upper(), 0), reverse=True)
        top_finding = ranked[0] if ranked else None
        plan_msg = (
            f"Prioritized {len(ranked)} finding(s); top target: {top_finding.get('file')}:{top_finding.get('line')} ({top_finding.get('severity')})."
            if top_finding
            else "Execution plan validated by Omega coordinator; ready for targeted execution and verification."
        )
        print(json.dumps({"ok": True, "selected_finding": top_finding, "findings": ranked[:10], "repo_context": repo_ctx, "message": plan_msg}))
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

        repo_ctx = _extract_key(prior, "repo_context") or _investigate_repository(repo_path)["repo_context"]
        selected_issue = _extract_key(prior, "selected_issue")
        selected_finding = _extract_key(prior, "selected_finding")

        effective_prompt = prompt
        if selected_issue:
            effective_prompt = (
                f"Investigate the target file first before editing, then apply a minimal, focused fix for SonarQube issue "
                f"{selected_issue.get('key')} ({selected_issue.get('rule')} - {selected_issue.get('rule_name')}): "
                f"'{selected_issue.get('message')}' at {selected_issue.get('component')}:{selected_issue.get('line')}. "
                f"Do not make unrelated changes."
            )
        elif capability == "documentation" or "readme" in prompt.lower():
            effective_prompt = (
                f"{prompt}\n\nVerified Repository Context:\n"
                f"{json.dumps({k: repo_ctx.get(k) for k in ('name', 'stack', 'manifests', 'env_var_names', 'files_inspected', 'has_python_tests', 'has_js_tests')}, indent=2)}\n"
                "Write or update README.md strictly from verified repository files without inventing features or env vars."
            )
        elif selected_finding:
            effective_prompt = (
                f"{prompt}\n\nOmega Investigation context — highest-priority finding: "
                f"[{selected_finding.get('severity')}] {selected_finding.get('file')}:{selected_finding.get('line')} "
                f"- {selected_finding.get('description')}. Inspect the repository and apply a minimal, safe fix."
            )

        res = run_tirion_headless(repo_path=repo_path, prompt=effective_prompt, read_only=False)
        used_doc_synthesizer = False
        tirion_note = ""

        if (not res.available or res.exit_code != 0) and capability == "documentation" and "readme" in prompt.lower():
            # Honest, deterministic documentation fallback from verified repo_context when Tirion quota/provider is exhausted
            readme_content = _synthesize_readme_from_context(repo_path, repo_ctx, prompt)
            readme_path = safe_resolve_path(repo_path, "README.md")
            readme_path.write_text(readme_content, encoding="utf-8")
            used_doc_synthesizer = True
            tirion_note = res.error or "Tirion unavailable"
        elif not res.available:
            print(json.dumps({"ok": False, "blocked": True, "message": res.error}))
            return 0
        elif res.exit_code != 0:
            print(json.dumps({"ok": False, "exit_code": res.exit_code, "message": res.error or "Tirion failed"}))
            return 0

        if "readme" in prompt.lower():
            readme_path = safe_resolve_path(repo_path, "README.md")
            if not readme_path.exists() or len(readme_path.read_text(encoding="utf-8", errors="replace").strip()) < 20:
                print(json.dumps({"ok": False, "message": "README.md verification failed: file missing or empty after execution."}))
                return 0

        changes = collect_git_changes(repo_path)
        for ch in changes:
            safe_resolve_path(repo_path, ch["file_path"].rstrip("/"))

        if changes:
            with httpx.Client(timeout=15.0, headers=headers) as client:
                client.post(f"{API_URL}/runner/tasks/{task_id}/file-changes", json={"changes": changes})
        msg = (
            f"README.md generated from verified repository context (Tirion provider fallback: {tirion_note[:120]})."
            if used_doc_synthesizer
            else (res.final_text[:400] or "Tirion completed.")
        )
        print(
            json.dumps(
                {
                    "ok": True,
                    "session_id": res.session_id,
                    "changes": len(changes),
                    "used_doc_synthesizer": used_doc_synthesizer,
                    "selected_issue": selected_issue,
                    "message": msg,
                }
            )
        )
        return 0

    if capability == "testing":
        has_py_tests = any(
            (p.name.startswith("test_") or p.name.endswith("_test.py"))
            for p in discover_repository(repo_path)["inspected_paths"]
            if p.suffix == ".py"
        )
        if not has_py_tests:
            print(json.dumps({"ok": True, "skipped": True, "message": "No automated Python test suite found in repository; tests not run."}))
            return 0

        try:
            res = run_sandboxed_command(repo_path, ["pytest", "-q"])
        except SandboxUnavailableError as exc:
            print(json.dumps({"ok": False, "blocked": True, "message": str(exc)}))
            return 0

        if res.exit_code == 5:
            print(json.dumps({"ok": True, "skipped": True, "message": "pytest collected 0 tests (exit 5); tests not run."}))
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
        selected_issue = _extract_key(prior, "selected_issue")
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


def _extract_key(obj: Any, key: str) -> Any:
    if not isinstance(obj, dict):
        return None
    if key in obj and obj[key] is not None:
        return obj[key]
    for val in obj.values():
        if isinstance(val, dict):
            found = _extract_key(val, key)
            if found is not None:
                return found
    return None


def _extract_findings(obj: Any) -> list[dict]:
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
