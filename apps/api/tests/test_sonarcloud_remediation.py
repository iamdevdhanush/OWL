import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "apps" / "runner"))

from integrations.sonarcloud import (  # noqa: E402
    SonarCloudAuthError,
    SonarCloudClient,
    SonarCloudIssue,
    SonarCloudRateLimitError,
)
from issue_selector import evaluate_issue, select_best_issue  # noqa: E402


def test_sonarcloud_pagination_and_rule_enrichment():
    def handler(request: httpx.Request) -> httpx.Response:
        page = int(request.url.params.get("p", "1"))
        if page == 1:
            return httpx.Response(
                200,
                json={
                    "paging": {"pageIndex": 1, "pageSize": 1, "total": 2},
                    "issues": [
                        {
                            "key": "ISS-1",
                            "rule": "python:S3516",
                            "severity": "BLOCKER",
                            "type": "CODE_SMELL",
                            "component": "proj:a.py",
                            "line": 10,
                            "message": "Refactor return",
                            "status": "OPEN",
                        }
                    ],
                    "rules": [{"key": "python:S3516", "name": "Invariant return", "htmlDesc": "<p>Fix</p>"}],
                },
            )
        return httpx.Response(
            200,
            json={
                "paging": {"pageIndex": 2, "pageSize": 1, "total": 2},
                "issues": [
                    {
                        "key": "ISS-2",
                        "rule": "python:S100",
                        "severity": "MINOR",
                        "type": "CODE_SMELL",
                        "component": "proj:b.py",
                        "line": 5,
                        "message": "Rename",
                        "status": "OPEN",
                    }
                ],
                "rules": [{"key": "python:S100", "name": "Naming", "htmlDesc": "<p>Rename</p>"}],
            },
        )

    client = SonarCloudClient(token="", transport=httpx.MockTransport(handler))
    issues = client.list_open_issues("proj", page_size=1)
    assert len(issues) == 2
    assert issues[0].key == "ISS-1"
    assert issues[0].rule_name == "Invariant return"
    assert issues[1].key == "ISS-2"


def test_sonarcloud_rate_limit_retries_and_auth_errors():
    attempts = {"count": 0}

    def retry_handler(request: httpx.Request) -> httpx.Response:
        attempts["count"] += 1
        if attempts["count"] < 2:
            return httpx.Response(429, headers={"Retry-After": "0"})
        return httpx.Response(200, json={"component": {"key": "p", "name": "P"}, "projectStatus": {"status": "OK"}})

    c_retry = SonarCloudClient(token="", backoff_seconds=0.01, transport=httpx.MockTransport(retry_handler))
    summary = c_retry.get_project_summary("p")
    assert summary.quality_gate_status == "OK"
    assert attempts["count"] == 3

    def exhaust_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, headers={"Retry-After": "0"})

    c_exhaust = SonarCloudClient(token="", max_retries=1, backoff_seconds=0.01, transport=httpx.MockTransport(exhaust_handler))
    with pytest.raises(SonarCloudRateLimitError):
        c_exhaust.get_project_summary("p")

    def unauth_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401)

    c_unauth = SonarCloudClient(token="bad-token", transport=httpx.MockTransport(unauth_handler))
    with pytest.raises(SonarCloudAuthError):
        c_unauth.get_project_summary("p")

    c_no_token = SonarCloudClient(token="")
    with pytest.raises(SonarCloudAuthError):
        c_no_token.require_auth_for_submission()


def test_issue_selection_escalation_stale_and_specific_resolution():
    repo_root = Path(__file__).resolve().parents[3]  # d:\OWL
    stale = SonarCloudIssue(
        key="STALE-1",
        rule="python:S1",
        severity="BLOCKER",
        issue_type="BUG",
        component="iamdevdhanush_OWL:does/not/exist.py",
        line=1,
        message="Missing file",
        status="OPEN",
    )
    assert evaluate_issue(stale, repo_root).action == "skip"

    sec_issue = SonarCloudIssue(
        key="SEC-1",
        rule="python:S2068",
        severity="BLOCKER",
        issue_type="VULNERABILITY",
        component="iamdevdhanush_OWL:apps/runner/capability_exec.py",
        line=15,
        message="Hard-coded credential detected",
        status="OPEN",
    )
    assert evaluate_issue(sec_issue, repo_root).action == "escalate"

    real_issue = SonarCloudIssue(
        key="AaKJEvrdsHYeWLqgrk8T",
        rule="python:S3516",
        severity="BLOCKER",
        issue_type="CODE_SMELL",
        component="iamdevdhanush_OWL:apps/runner/capability_exec.py",
        line=21,
        message="Refactor this method to not always return the same value.",
        status="OPEN",
        rule_name="Functions returns should not be invariant",
    )
    best, _ = select_best_issue([stale, sec_issue, real_issue], repo_root)
    assert best is not None
    assert best.issue.key == "AaKJEvrdsHYeWLqgrk8T"
    assert best.action == "remediate"

    # Specific issue resolution must NOT pass if issue is still OPEN
    def open_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"issues": [{"key": "AaKJEvrdsHYeWLqgrk8T", "status": "OPEN", "resolution": ""}]})

    c_open = SonarCloudClient(token="", transport=httpx.MockTransport(open_handler))
    resolved, _ = c_open.is_issue_resolved("AaKJEvrdsHYeWLqgrk8T")
    assert resolved is False

    def closed_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"issues": [{"key": "AaKJEvrdsHYeWLqgrk8T", "status": "CLOSED", "resolution": "FIXED"}]})

    c_closed = SonarCloudClient(token="", transport=httpx.MockTransport(closed_handler))
    resolved2, _ = c_closed.is_issue_resolved("AaKJEvrdsHYeWLqgrk8T")
    assert resolved2 is True
