import json
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path


@dataclass
class TirionResult:
    available: bool
    exit_code: int
    final_text: str
    outcome: str
    session_id: str
    events: list[dict]
    error: str = ""


def is_tirion_available() -> bool:
    return _find_tirion_bin() is not None


def _find_tirion_bin() -> str | None:
    found = shutil.which("tirion")
    if found:
        return found
    win_default = Path.home() / "AppData" / "Local" / "Programs" / "tirion" / "tirion.exe"
    if win_default.exists():
        return str(win_default)
    return None


def run_tirion_headless(
    repo_path: Path,
    prompt: str,
    read_only: bool = False,
    timeout_seconds: int = 300,
) -> TirionResult:
    """Invoke Tirion CLI headlessly with fail-on-ask permission safety."""
    tirion_bin = _find_tirion_bin()
    if not tirion_bin:
        return TirionResult(
            available=False,
            exit_code=127,
            final_text="",
            outcome="unavailable",
            session_id="",
            events=[],
            error="Tirion CLI is not installed or not in PATH. Install from https://www.tirioncode.com/docs/",
        )

    cmd = [
        tirion_bin,
        "--cd",
        str(repo_path),
        "--prompt",
        prompt,
        "--format",
        "result-json",
        "--prompt-permission-mode",
        "fail-on-ask",
        "--timeout",
        str(timeout_seconds),
    ]
    if read_only:
        cmd.extend(["--mode", "ask"])

    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout_seconds + 15,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return TirionResult(
            available=True,
            exit_code=124,
            final_text="",
            outcome="timeout",
            session_id="",
            events=[],
            error=f"Tirion timed out after {timeout_seconds}s",
        )

    parsed: dict = {}
    if proc.stdout.strip():
        try:
            parsed = json.loads(proc.stdout.strip())
        except json.JSONDecodeError:
            parsed = {"final_text": proc.stdout.strip()}

    raw_outcome = parsed.get("outcome", "completed" if proc.returncode == 0 else "failed")
    outcome_str = raw_outcome.get("status", "unknown") if isinstance(raw_outcome, dict) else str(raw_outcome)

    return TirionResult(
        available=True,
        exit_code=parsed.get("exit_code", proc.returncode),
        final_text=parsed.get("final_text", proc.stdout.strip()),
        outcome=outcome_str,
        session_id=parsed.get("session_id", ""),
        events=[],
        error=parsed.get("error", proc.stderr.strip()) if proc.returncode != 0 else "",
    )

