from dataclasses import dataclass
from pathlib import Path

from integrations.sonarcloud import SonarCloudIssue

SEVERITY_WEIGHTS = {
    "BLOCKER": 100,
    "CRITICAL": 80,
    "MAJOR": 50,
    "MINOR": 20,
    "INFO": 10,
}

TYPE_WEIGHTS = {
    "VULNERABILITY": 50,
    "BUG": 35,
    "CODE_SMELL": 15,
}

# Rules or keywords that require human architectural or security design decisions
ESCALATE_KEYWORDS = (
    "hard-coded credential",
    "cryptographic",
    "cipher",
    "architecture",
    "dependency cycle",
    "sql injection",
    "authentication",
)


@dataclass
class IssueSelectionDecision:
    issue: SonarCloudIssue
    action: str  # "remediate" | "escalate" | "skip"
    priority_score: int
    confidence: str  # "high" | "medium" | "low"
    regression_risk: str  # "low" | "medium" | "high"
    reason: str


def _relative_component_path(component: str) -> str:
    if ":" in component:
        return component.split(":", 1)[1]
    return component


def _has_tests_for_repo(repo_path: Path) -> bool:
    return (
        (repo_path / "tests").exists()
        or any(repo_path.rglob("test_*.py"))
        or any(repo_path.rglob("*.test.mjs"))
        or any(repo_path.rglob("*.test.ts"))
    )


def evaluate_issue(issue: SonarCloudIssue, repo_path: Path) -> IssueSelectionDecision:
    """Evaluate a SonarQube Cloud finding and decide whether to remediate, escalate, or skip."""
    sev_score = SEVERITY_WEIGHTS.get(issue.severity.upper(), 10)
    type_score = TYPE_WEIGHTS.get(issue.issue_type.upper(), 10)
    has_tests = _has_tests_for_repo(repo_path)

    rel_path = _relative_component_path(issue.component)
    target_exists = (repo_path / rel_path).exists() if rel_path else False

    lowered = f"{issue.message} {issue.rule_name} {issue.rule_description}".lower()
    needs_architecture_or_security_review = any(kw in lowered for kw in ESCALATE_KEYWORDS)

    if not target_exists:
        return IssueSelectionDecision(
            issue=issue,
            action="skip",
            priority_score=0,
            confidence="low",
            regression_risk="high",
            reason=f"Stale finding: component `{rel_path}` does not exist in workspace.",
        )

    if issue.issue_type.upper() == "VULNERABILITY" and needs_architecture_or_security_review:
        return IssueSelectionDecision(
            issue=issue,
            action="escalate",
            priority_score=sev_score + type_score,
            confidence="low",
            regression_risk="high",
            reason="Security vulnerability requires human security/architectural review before automated edit.",
        )

    if needs_architecture_or_security_review:
        return IssueSelectionDecision(
            issue=issue,
            action="escalate",
            priority_score=sev_score + type_score,
            confidence="low",
            regression_risk="high",
            reason="Finding involves architectural or security-sensitive logic; escalating for human decision.",
        )

    test_bonus = 20 if has_tests else -15
    score = sev_score + type_score + test_bonus
    confidence = "high" if has_tests and issue.line is not None else "medium"
    regression_risk = "low" if has_tests else "medium"

    if issue.severity.upper() in ("INFO", "MINOR") and not has_tests:
        return IssueSelectionDecision(
            issue=issue,
            action="skip",
            priority_score=score,
            confidence="low",
            regression_risk="medium",
            reason="Low-severity finding in repository without automated tests; skipping to avoid unverified regression.",
        )

    return IssueSelectionDecision(
        issue=issue,
        action="remediate",
        priority_score=score,
        confidence=confidence,
        regression_risk=regression_risk,
        reason=(
            f"Actionable {issue.severity} {issue.issue_type} ({issue.rule}) at {rel_path}:{issue.line or '?'}; "
            f"tests_present={has_tests}, confidence={confidence}, regression_risk={regression_risk}."
        ),
    )


def select_best_issue(issues: list[SonarCloudIssue], repo_path: Path) -> tuple[IssueSelectionDecision | None, list[IssueSelectionDecision]]:
    """Evaluate all open issues and return the highest-priority actionable candidate plus all decisions."""
    decisions = [evaluate_issue(issue, repo_path) for issue in issues]
    decisions.sort(key=lambda d: d.priority_score, reverse=True)
    for d in decisions:
        if d.action == "remediate":
            return d, decisions
    return None, decisions

