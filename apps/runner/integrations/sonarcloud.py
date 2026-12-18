import os
import time
from dataclasses import dataclass, field
from typing import Any

import httpx


class SonarCloudError(RuntimeError):
    """Base error for SonarQube Cloud client."""


class SonarCloudAuthError(SonarCloudError):
    """Raised on missing, invalid, or unauthorized credentials."""


class SonarCloudRateLimitError(SonarCloudError):
    """Raised when rate-limit retries are exhausted."""


@dataclass
class SonarCloudIssue:
    key: str
    rule: str
    severity: str
    issue_type: str
    component: str
    line: int | None
    message: str
    status: str
    resolution: str = ""
    effort: str = ""
    rule_name: str = ""
    rule_description: str = ""


@dataclass
class SonarCloudProjectSummary:
    project_key: str
    name: str
    qualifier: str
    visibility: str
    quality_gate_status: str
    conditions: list[dict[str, Any]] = field(default_factory=list)
    authenticated: bool = False


class SonarCloudClient:
    """Official SonarQube Cloud REST API client.

    Supports unauthenticated read-only queries on public projects and
    explicitly requires a token for authenticated operations / analysis submission.
    """

    def __init__(
        self,
        base_url: str = "https://sonarcloud.io",
        token: str | None = None,
        max_retries: int = 3,
        backoff_seconds: float = 1.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self._token = (token if token is not None else (os.getenv("SONARCLOUD_TOKEN") or os.getenv("SONAR_TOKEN") or "")).strip()
        self.max_retries = max_retries
        self.backoff_seconds = backoff_seconds
        self._transport = transport

    @property
    def has_token(self) -> bool:
        return bool(self._token)

    def _headers(self) -> dict[str, str]:
        if self._token:
            return {"Authorization": f"Bearer {self._token}"}
        return {}

    def _redact(self, text: str) -> str:
        if self._token and self._token in text:
            return text.replace(self._token, "[REDACTED]")
        return text

    def _request(self, method: str, path: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        url = f"{self.base_url}{path}"
        with httpx.Client(timeout=15.0, headers=self._headers(), transport=self._transport) as client:
            for attempt in range(self.max_retries + 1):
                try:
                    resp = client.request(method, url, params=params)
                except httpx.RequestError as exc:
                    if attempt >= self.max_retries:
                        raise SonarCloudError(
                            self._redact(f"SonarQube Cloud network error on {path}: {type(exc).__name__}")
                        ) from exc
                    time.sleep(min(self.backoff_seconds * (2**attempt), 10.0))
                    continue
                if resp.status_code in (401, 403):
                    raise SonarCloudAuthError(
                        f"SonarQube Cloud authentication/authorization failed ({resp.status_code}) on {path}"
                    )
                if resp.status_code == 429 or resp.status_code >= 500:
                    if attempt >= self.max_retries:
                        if resp.status_code == 429:
                            raise SonarCloudRateLimitError(f"SonarQube Cloud rate limit exceeded on {path}")
                        raise SonarCloudError(f"SonarQube Cloud server error ({resp.status_code}) on {path}")
                    retry_after = resp.headers.get("Retry-After")
                    delay = float(retry_after) if retry_after and retry_after.isdigit() else self.backoff_seconds * (2**attempt)
                    time.sleep(min(delay, 10.0))
                    continue
                if resp.status_code >= 400:
                    raise SonarCloudError(f"SonarQube Cloud API error ({resp.status_code}) on {path}")
                return resp.json()
        raise SonarCloudError(f"Request failed after retries on {path}")

    def get_project_summary(self, project_key: str) -> SonarCloudProjectSummary:
        comp = self._request("GET", "/api/components/show", {"component": project_key}).get("component", {})
        qg = self._request("GET", "/api/qualitygates/project_status", {"projectKey": project_key}).get("projectStatus", {})
        return SonarCloudProjectSummary(
            project_key=comp.get("key", project_key),
            name=comp.get("name", project_key),
            qualifier=comp.get("qualifier", "TRK"),
            visibility=comp.get("visibility", "public"),
            quality_gate_status=qg.get("status", "NONE"),
            conditions=qg.get("conditions", []),
            authenticated=self.has_token,
        )

    def list_open_issues(
        self,
        project_key: str,
        page_size: int = 100,
        max_pages: int = 20,
    ) -> list[SonarCloudIssue]:
        issues: list[SonarCloudIssue] = []
        rules_by_key: dict[str, dict[str, Any]] = {}

        for page in range(1, max_pages + 1):
            data = self._request(
                "GET",
                "/api/issues/search",
                {
                    "componentKeys": project_key,
                    "resolved": "false",
                    "additionalFields": "rules",
                    "ps": page_size,
                    "p": page,
                },
            )
            for rule in data.get("rules", []):
                if "key" in rule:
                    rules_by_key[rule["key"]] = rule

            raw_issues = data.get("issues", [])
            for item in raw_issues:
                r_key = item.get("rule", "")
                r_meta = rules_by_key.get(r_key, {})
                issues.append(
                    SonarCloudIssue(
                        key=item["key"],
                        rule=r_key,
                        severity=item.get("severity", "INFO"),
                        issue_type=item.get("type", "CODE_SMELL"),
                        component=item.get("component", ""),
                        line=item.get("line"),
                        message=item.get("message", ""),
                        status=item.get("status", "OPEN"),
                        resolution=item.get("resolution", ""),
                        effort=item.get("effort", ""),
                        rule_name=r_meta.get("name", ""),
                        rule_description=(r_meta.get("htmlDesc") or r_meta.get("mdDesc") or "")[:1500],
                    )
                )

            paging = data.get("paging", {})
            total = paging.get("total", len(issues))
            if page * page_size >= total or not raw_issues:
                break

        return issues

    def get_issue(self, issue_key: str) -> SonarCloudIssue | None:
        data = self._request(
            "GET",
            "/api/issues/search",
            {"issues": issue_key, "additionalFields": "rules"},
        )
        raw_issues = data.get("issues", [])
        if not raw_issues:
            return None
        rules_by_key = {r["key"]: r for r in data.get("rules", []) if "key" in r}
        item = raw_issues[0]
        r_meta = rules_by_key.get(item.get("rule", ""), {})
        return SonarCloudIssue(
            key=item["key"],
            rule=item.get("rule", ""),
            severity=item.get("severity", "INFO"),
            issue_type=item.get("type", "CODE_SMELL"),
            component=item.get("component", ""),
            line=item.get("line"),
            message=item.get("message", ""),
            status=item.get("status", "OPEN"),
            resolution=item.get("resolution", ""),
            effort=item.get("effort", ""),
            rule_name=r_meta.get("name", ""),
            rule_description=(r_meta.get("htmlDesc") or r_meta.get("mdDesc") or "")[:1500],
        )

    def is_issue_resolved(self, issue_key: str) -> tuple[bool, str]:
        """Verify that a specific issue is actually resolved, independent of Quality Gate status."""
        issue = self.get_issue(issue_key)
        if issue is None:
            return False, f"Issue {issue_key} not found in SonarQube Cloud"
        resolved = issue.status in ("CLOSED", "RESOLVED") or issue.resolution in ("FIXED", "REMOVED")
        return resolved, f"Issue {issue_key} status={issue.status} resolution={issue.resolution or 'NONE'}"

    def require_auth_for_submission(self) -> None:
        if not self.has_token:
            raise SonarCloudAuthError(
                "SONARCLOUD_TOKEN (or SONAR_TOKEN) is required for authenticated SonarQube Cloud analysis submission."
            )

    def wait_for_ce_task(self, ce_task_id: str, timeout_seconds: float = 120.0) -> tuple[str, str]:
        """Poll SonarQube Cloud Compute Engine task until terminal status."""
        self.require_auth_for_submission()
        deadline = time.monotonic() + timeout_seconds
        while time.monotonic() < deadline:
            data = self._request("GET", "/api/ce/task", {"id": ce_task_id})
            task = data.get("task", {})
            status = task.get("status", "UNKNOWN")
            if status == "SUCCESS":
                return "SUCCESS", task.get("analysisId", "")
            if status in ("FAILED", "CANCELED"):
                return status, ""
            time.sleep(2.0)
        return "TIMEOUT", ""

