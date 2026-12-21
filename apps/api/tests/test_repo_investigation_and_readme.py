import io
import json
import sys
from pathlib import Path
from unittest.mock import patch

import pytest

RUNNER_DIR = Path(__file__).resolve().parents[2] / "runner"
if str(RUNNER_DIR) not in sys.path:
    sys.path.insert(0, str(RUNNER_DIR))

import capability_exec  # noqa: E402
from app.db.models import PermissionLevel  # noqa: E402
from app.services.planner import analyze_request  # noqa: E402
from integrations.tirion import TirionResult  # noqa: E402


def _make_sample_js_repo(root: Path) -> None:
    (root / ".git").mkdir()
    (root / ".git" / "config").write_text("[core]\n", encoding="utf-8")
    (root / "node_modules" / "pkg").mkdir(parents=True)
    (root / "node_modules" / "pkg" / "index.js").write_text("console.log('ignored');", encoding="utf-8")
    (root / "src" / "components").mkdir(parents=True)
    (root / "src" / "App.tsx").write_text("export function App() { return <div>OWL</div>; }\n", encoding="utf-8")
    (root / "src" / "components" / "Button.tsx").write_text("export const Btn = () => <button>Go</button>;\n", encoding="utf-8")
    (root / "package.json").write_text(
        json.dumps(
            {
                "name": "sample-web-app",
                "scripts": {"dev": "vite", "build": "vite build"},
                "dependencies": {"react": "^19.0.0"},
                "devDependencies": {"typescript": "^5.6.0"},
            }
        ),
        encoding="utf-8",
    )
    (root / ".env.example").write_text("VITE_API_URL=http://localhost:8000\n", encoding="utf-8")
    (root / "logo.png").write_bytes(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")
    (root / "huge.txt").write_text("A" * (300 * 1024), encoding="utf-8")


def test_repository_discovery_ignores_generated_binary_and_large_files(tmp_path: Path):
    repo = tmp_path / "repo"
    repo.mkdir()
    _make_sample_js_repo(repo)

    res = capability_exec.discover_repository(repo)
    rel_inspected = {str(p.relative_to(repo)).replace("\\", "/") for p in res["inspected_paths"]}
    skipped_map = {s["path"].replace("\\", "/"): s["reason"] for s in res["skipped"]}

    assert "package.json" in rel_inspected
    assert "src/App.tsx" in rel_inspected
    assert "src/components/Button.tsx" in rel_inspected
    assert ".env.example" in rel_inspected
    assert ".git/config" not in rel_inspected
    assert "node_modules/pkg/index.js" not in rel_inspected
    assert skipped_map.get("logo.png") == "binary"
    assert "too_large" in skipped_map.get("huge.txt", "")


def test_investigate_missing_and_unreadable_files(tmp_path: Path):
    with pytest.raises(FileNotFoundError):
        capability_exec.discover_repository(tmp_path / "does-not-exist")

    repo = tmp_path / "unreadable_repo"
    repo.mkdir()
    bad = repo / "broken.py"
    bad.write_text("print('ok')\n", encoding="utf-8")

    orig_read_text = Path.read_text

    def fake_read_text(self: Path, *args, **kwargs):
        if self.name == "broken.py":
            raise PermissionError("Permission denied")
        return orig_read_text(self, *args, **kwargs)

    with patch.object(Path, "read_text", fake_read_text):
        inv = capability_exec._investigate_repository(repo)

    assert len(inv["repo_context"]["files_unreadable"]) == 1
    assert inv["repo_context"]["files_unreadable"][0]["path"] == "broken.py"


def test_planner_orders_investigate_before_plan_and_skips_coding_for_pure_readme():
    plan = analyze_request(
        "Investigate this repository and create a comprehensive README.md",
        "sample-web-app",
        PermissionLevel.BRANCH_MODIFY,
    )
    caps = [s["capability"] for s in plan["steps"]]
    assert caps.index("investigator") < caps.index("planner")
    assert "documentation" in caps
    assert "coding" not in caps
    assert "testing" not in caps


def test_handoff_and_readme_creation_with_verification(tmp_path: Path, monkeypatch):
    repo = tmp_path / "web_repo"
    repo.mkdir()
    _make_sample_js_repo(repo)

    inv = capability_exec._investigate_repository(repo)
    assert inv["repo_context"]["manifests"]["package_json"]["name"] == "sample-web-app"
    assert "VITE_API_URL" in inv["repo_context"]["env_var_names"]

    # Simulate Tirion quota failure on documentation -> deterministic verified README synthesis
    monkeypatch.setattr(
        capability_exec,
        "run_tirion_headless",
        lambda **kwargs: TirionResult(
            available=True,
            exit_code=1,
            final_text="",
            outcome="provider_unavailable",
            session_id="",
            events=[],
            error="RESOURCE_EXHAUSTED",
        ),
    )
    monkeypatch.setattr(capability_exec, "collect_git_changes", lambda p: [{"file_path": "README.md", "change_type": "added", "diff_text": "+# sample-web-app"}])

    class _DummyClient:
        def __init__(self, *a, **kw):
            pass
        def __enter__(self):
            return self
        def __exit__(self, *a):
            return False
        def post(self, *a, **kw):
            return None

    monkeypatch.setattr(capability_exec.httpx, "Client", _DummyClient)

    payload = {
        "taskId": "t-readme-1",
        "capability": "documentation",
        "repoPath": str(repo),
        "permissionLevel": "branch_modify",
        "prompt": "Investigate this repository and create a comprehensive README.md",
        "priorContext": {"repo_context": inv["repo_context"]},
    }
    buf = io.StringIO()
    monkeypatch.setattr(sys, "stdin", io.StringIO(json.dumps(payload)))
    monkeypatch.setattr(sys, "stdout", buf)

    rc = capability_exec.main()
    assert rc == 0
    out = json.loads(buf.getvalue())
    assert out["ok"] is True
    assert out["used_doc_synthesizer"] is True
    readme = (repo / "README.md").read_text(encoding="utf-8")
    assert "sample-web-app" in readme
    assert "VITE_API_URL" in readme
    assert "react" in readme


def test_failed_coding_cannot_claim_ok_or_completed(tmp_path: Path, monkeypatch):
    repo = tmp_path / "code_repo"
    repo.mkdir()
    (repo / "app.py").write_text("x = 1\n", encoding="utf-8")

    monkeypatch.setattr(
        capability_exec,
        "run_tirion_headless",
        lambda **kwargs: TirionResult(
            available=True,
            exit_code=1,
            final_text="",
            outcome="failed",
            session_id="",
            events=[],
            error="Simulated Tirion failure",
        ),
    )
    payload = {
        "taskId": "t-code-fail",
        "capability": "coding",
        "repoPath": str(repo),
        "permissionLevel": "branch_modify",
        "prompt": "Fix bug in app.py",
        "priorContext": {},
    }
    buf = io.StringIO()
    monkeypatch.setattr(sys, "stdin", io.StringIO(json.dumps(payload)))
    monkeypatch.setattr(sys, "stdout", buf)

    capability_exec.main()
    out = json.loads(buf.getvalue())
    assert out["ok"] is False
    assert "Simulated Tirion failure" in out["message"]

