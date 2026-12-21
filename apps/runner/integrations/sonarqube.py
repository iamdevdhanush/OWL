import shutil
import subprocess
import time
from dataclasses import dataclass, field
from pathlib import Path

import httpx


@dataclass
class SonarResult:
    status: str  # matches SonarStatus enum values
    project_key: str
    ce_task_id: str = ""
    quality_gate_status: str = "NONE"
    bugs: int = 0
    vulnerabilities: int = 0
    code_smells: int = 0
    security_hotspots: int = 0
    findings: list[dict] = field(default_factory=list)
    message: str = ""


def _parse_report_task(report_path: Path) -> dict[str, str]:
    data: dict[str, str] = {}
    if not report_path.exists():
        return data
    for line in report_path.read_text(encoding="utf-8", errors="replace").splitlines():
        if "=" in line:
            k, v = line.split("=", 1)
            data[k.strip()] = v.strip()
    return data


def _redact_token(text: str, token: str) -> str:
    if token and token in text:
        return text.replace(token, "[REDACTED]")
    return text


def validate_sonar_token_format(token: str) -> str | None:
    """Return an error reason if token is empty or contains control/whitespace characters."""
    if not token:
        return "SONAR_TOKEN is not configured."
    for idx, ch in enumerate(token):
        if ord(ch) < 32 or ord(ch) == 127 or ch.isspace():
            return f"SONAR_TOKEN contains invalid control/whitespace character at position {idx}."
    return None


def validate_sonarqube_auth(
    sonar_host_url: str,
    sonar_token: str,
    timeout_seconds: float = 10.0,
    transport: httpx.BaseTransport | None = None,
) -> tuple[bool, str]:
    """Validate local SonarQube token via GET /api/authentication/validate (fail closed)."""
    if not sonar_host_url:
        return False, "SONAR_HOST_URL is not configured."
    token_err = validate_sonar_token_format(sonar_token)
    if token_err:
        return False, token_err

    base = sonar_host_url.rstrip("/")
    headers = {"Authorization": f"Bearer {sonar_token}"}
    try:
        with httpx.Client(timeout=timeout_seconds, headers=headers, transport=transport) as client:
            resp = client.get(f"{base}/api/authentication/validate")
    except httpx.RequestError as exc:
        return False, _redact_token(f"SonarQube server unreachable: {type(exc).__name__}", sonar_token)

    if resp.status_code in (401, 403):
        return False, f"SonarQube authentication rejected (HTTP {resp.status_code})."
    if resp.status_code >= 500:
        return False, f"SonarQube server unavailable (HTTP {resp.status_code})."
    if resp.status_code != 200:
        return False, f"SonarQube validation returned unexpected HTTP {resp.status_code}."

    try:
        valid = bool(resp.json().get("valid", False))
    except ValueError:
        return False, "SonarQube validation returned non-JSON response."

    if not valid:
        return False, "SonarQube rejected token (valid=false)."
    return True, "Authenticated."


def run_sonarqube_analysis(
    repo_path: Path,
    project_key: str,
    sonar_host_url: str,
    sonar_token: str,
    timeout_seconds: int = 180,
) -> SonarResult:
    """Run sonar-scanner (native or Docker CLI) and poll SonarQube Compute Engine + Quality Gate APIs."""
    scanner_bin = shutil.which("sonar-scanner")
    docker_bin = shutil.which("docker")
    if not scanner_bin and not docker_bin:
        return SonarResult(
            status="Scan unavailable",
            project_key=project_key,
            message="Neither sonar-scanner CLI nor docker is available in PATH.",
        )

    if not sonar_host_url or not sonar_token:
        return SonarResult(
            status="Scan unavailable",
            project_key=project_key,
            message="SONAR_HOST_URL or SONAR_TOKEN is not configured.",
        )

    auth_ok, auth_msg = validate_sonarqube_auth(sonar_host_url, sonar_token)
    if not auth_ok:
        return SonarResult(
            status="Scan unavailable",
            project_key=project_key,
            message=auth_msg,
        )

    exclusions = "-Dsonar.exclusions=**/node_modules/**,**/dist/**,**/.next/**,**/__pycache__/**,**/.venv/**,**/.git/**"
    if scanner_bin:
        cmd = [
            scanner_bin,
            f"-Dsonar.projectKey={project_key}",
            "-Dsonar.sources=.",
            exclusions,
            f"-Dsonar.host.url={sonar_host_url.rstrip('/')}",
            f"-Dsonar.token={sonar_token}",
        ]
    else:
        container_host = sonar_host_url.rstrip("/").replace("127.0.0.1", "host.docker.internal").replace("localhost", "host.docker.internal")
        cmd = [
            docker_bin,
            "run",
            "--rm",
            "--add-host=host.docker.internal:host-gateway",
            "-v",
            f"{repo_path.resolve()}:/usr/src",
            "sonarsource/sonar-scanner-cli",
            f"-Dsonar.projectKey={project_key}",
            "-Dsonar.sources=.",
            exclusions,
            "-Dsonar.working.directory=/usr/src/.scannerwork",
            f"-Dsonar.host.url={container_host}",
            f"-Dsonar.token={sonar_token}",
        ]
    proc = subprocess.run(
        cmd,
        cwd=str(repo_path),
        capture_output=True,
        text=True,
        timeout=timeout_seconds,
        check=False,
    )
    if proc.returncode != 0:
        return SonarResult(
            status="Scan incomplete",
            project_key=project_key,
            message=_redact_token(f"sonar-scanner exited with {proc.returncode}: {proc.stderr[-500:]}", sonar_token),
        )

    headers = {"Authorization": f"Bearer {sonar_token}"}
    base = sonar_host_url.rstrip("/")
    analysis_id = ""
    ce_task_id = _parse_report_task(repo_path / ".scannerwork" / "report-task.txt").get("ceTaskId", "")

    with httpx.Client(timeout=10.0, headers=headers) as client:
        if not ce_task_id:
            act = client.get(f"{base}/api/ce/activity", params={"component": project_key, "ps": 1})
            if act.status_code == 200 and act.json().get("tasks"):
                ce_task_id = act.json()["tasks"][0].get("id", "")
        if not ce_task_id:
            return SonarResult(
                status="Quality gate not evaluated",
                project_key=project_key,
                message="Could not determine ceTaskId from report-task.txt or /api/ce/activity.",
            )

        deadline = time.monotonic() + 60.0
        while time.monotonic() < deadline:
            resp = client.get(f"{base}/api/ce/task", params={"id": ce_task_id})
            if resp.status_code != 200:
                return SonarResult(
                    status="Scan incomplete",
                    project_key=project_key,
                    ce_task_id=ce_task_id,
                    message=f"CE task API returned {resp.status_code}",
                )
            task_data = resp.json().get("task", {})
            ce_status = task_data.get("status", "")
            if ce_status == "SUCCESS":
                analysis_id = task_data.get("analysisId", "")
                break
            if ce_status in ("FAILED", "CANCELED"):
                return SonarResult(
                    status="Scan incomplete",
                    project_key=project_key,
                    ce_task_id=ce_task_id,
                    message=f"SonarQube CE task ended with {ce_status}",
                )
            time.sleep(1.5)

        if not analysis_id:
            return SonarResult(
                status="Quality gate not evaluated",
                project_key=project_key,
                ce_task_id=ce_task_id,
                message="Timed out waiting for SonarQube Compute Engine analysisId.",
            )

        qg_resp = client.get(f"{base}/api/qualitygates/project_status", params={"analysisId": analysis_id})
        if qg_resp.status_code != 200:
            return SonarResult(
                status="Quality gate not evaluated",
                project_key=project_key,
                ce_task_id=ce_task_id,
                message=f"Quality gate API returned {qg_resp.status_code}",
            )
        qg_status = qg_resp.json().get("projectStatus", {}).get("status", "NONE")

        issues_resp = client.get(
            f"{base}/api/issues/search",
            params={"componentKeys": project_key, "resolved": "false", "ps": 50},
        )
        issues = issues_resp.json().get("issues", []) if issues_resp.status_code == 200 else []

        bugs = sum(1 for i in issues if i.get("type") == "BUG")
        vulns = sum(1 for i in issues if i.get("type") == "VULNERABILITY")
        smells = sum(1 for i in issues if i.get("type") == "CODE_SMELL")

        final_status = "Scan completed and passed" if qg_status == "OK" else (
            "Scan completed and failed" if qg_status == "ERROR" else "Quality gate not evaluated"
        )
        return SonarResult(
            status=final_status,
            project_key=project_key,
            ce_task_id=ce_task_id,
            quality_gate_status=qg_status,
            bugs=bugs,
            vulnerabilities=vulns,
            code_smells=smells,
            findings=issues[:20],
            message=f"Quality Gate: {qg_status}",
        )

