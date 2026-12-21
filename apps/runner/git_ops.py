import subprocess
from dataclasses import dataclass
from pathlib import Path


@dataclass
class GitBranchContext:
    is_git_repo: bool
    original_branch: str
    working_branch: str
    base_commit_sha: str


def _run_git(repo_path: Path, args: list[str]) -> subprocess.CompletedProcess[str]:
    safe_dir = repo_path.resolve().as_posix()
    return subprocess.run(
        ["git", "-c", f"safe.directory={safe_dir}", *args],
        cwd=str(repo_path),
        capture_output=True,
        text=True,
        check=False,
    )


def prepare_task_branch(repo_path: Path, task_id: str, read_only: bool) -> GitBranchContext:
    """Ensure repo is valid and switch to an isolated task branch when modifying."""
    check = _run_git(repo_path, ["rev-parse", "--is-inside-work-tree"])
    if check.returncode != 0 or check.stdout.strip() != "true":
        return GitBranchContext(
            is_git_repo=False,
            original_branch="",
            working_branch="",
            base_commit_sha="",
        )

    orig_branch = _run_git(repo_path, ["rev-parse", "--abbrev-ref", "HEAD"]).stdout.strip() or "HEAD"
    base_sha = _run_git(repo_path, ["rev-parse", "HEAD"]).stdout.strip()
    working_branch = f"owl/task-{task_id[:8]}"

    if not read_only:
        _run_git(repo_path, ["checkout", "-B", working_branch])

    return GitBranchContext(
        is_git_repo=True,
        original_branch=orig_branch,
        working_branch=working_branch if not read_only else orig_branch,
        base_commit_sha=base_sha,
    )


def collect_git_changes(repo_path: Path, max_files: int = 50) -> list[dict[str, str]]:
    """Collect modified, added, and deleted files with unified diffs."""
    status = _run_git(repo_path, ["status", "--porcelain"])
    if status.returncode != 0:
        return []

    ignored_prefixes = (".scannerwork/", "__pycache__/", ".pytest_cache/", "node_modules/", ".next/")
    changes: list[dict[str, str]] = []
    for line in status.stdout.splitlines():
        if not line.strip():
            continue
        code = line[:2].strip()
        file_path = line[3:].strip()
        if file_path.startswith(ignored_prefixes) or "/__pycache__/" in file_path:
            continue
        if code in ("??", "A"):
            change_type = "added"
        elif "D" in code:
            change_type = "deleted"
        else:
            change_type = "modified"

        diff_res = _run_git(repo_path, ["diff", "--", file_path])
        changes.append(
            {
                "file_path": file_path,
                "change_type": change_type,
                "diff_text": diff_res.stdout[:10000],
            }
        )
        if len(changes) >= max_files:
            break
    return changes
