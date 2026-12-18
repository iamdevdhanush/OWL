import os
import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path


ALLOWED_COMMANDS = {"pytest", "python", "git", "npm", "npx", "node"}


class SandboxUnavailableError(RuntimeError):
    """Raised when mandatory Docker isolation is unavailable."""


@dataclass
class SandboxResult:
    exit_code: int
    stdout: str
    stderr: str
    passed: int = 0
    failed: int = 0
    skipped: int = 0


def safe_resolve_path(workspace_root: Path, target: str) -> Path:
    """Prevent path traversal outside the authorized workspace root."""
    root = workspace_root.resolve()
    resolved = (root / target).resolve()
    if not resolved.is_relative_to(root):
        raise PermissionError(f"Path traversal blocked: {target} escapes {root}")
    return resolved


def is_docker_sandbox_ready() -> tuple[bool, str]:
    docker_bin = shutil.which("docker")
    if not docker_bin:
        return False, "docker CLI not found in PATH"
    probe = subprocess.run([docker_bin, "info", "--format", "{{.ServerVersion}}"], capture_output=True, text=True, check=False)
    if probe.returncode != 0:
        return False, probe.stderr.strip() or "Docker daemon unreachable"
    return True, probe.stdout.strip()


def run_sandboxed_command(
    workspace_root: Path,
    command: list[str],
    timeout_seconds: int = 120,
    allow_network: bool = False,
) -> SandboxResult:
    """Execute untrusted repository commands strictly inside an isolated Docker container."""
    if not command or command[0] not in ALLOWED_COMMANDS:
        raise PermissionError(f"Command not in allowlist: {command[0] if command else '<empty>'}")

    ready, reason = is_docker_sandbox_ready()
    if not ready:
        raise SandboxUnavailableError(
            f"Mandatory Docker sandbox unavailable ({reason}). Host execution is disabled for untrusted repositories."
        )

    docker_cmd = [
        "docker",
        "run",
        "--rm",
        "--memory=512m",
        "--cpus=1.0",
        "--pids-limit=128",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "-v",
        f"{workspace_root.resolve()}:/workspace",
        "-w",
        "/workspace",
    ]
    if not allow_network:
        docker_cmd.append("--network=none")
    image = os.getenv("OWL_SANDBOX_IMAGE", "owl-sandbox:latest")
    docker_cmd.extend([image, *command])

    clean_env = {
        k: v
        for k, v in os.environ.items()
        if not any(secret_key in k.upper() for secret_key in ("KEY", "TOKEN", "SECRET", "PASSWORD"))
    }

    proc = subprocess.run(
        docker_cmd,
        cwd=str(workspace_root.resolve()),
        env=clean_env,
        capture_output=True,
        text=True,
        timeout=timeout_seconds,
        check=False,
    )

    output = f"{proc.stdout}\n{proc.stderr}"
    return SandboxResult(
        exit_code=proc.returncode,
        stdout=proc.stdout,
        stderr=proc.stderr,
        passed=_extract_count(output, r"(\d+)\s+passed"),
        failed=_extract_count(output, r"(\d+)\s+failed"),
        skipped=_extract_count(output, r"(\d+)\s+skipped"),
    )


def _extract_count(text: str, pattern: str) -> int:
    match = re.search(pattern, text)
    return int(match.group(1)) if match else 0
