from typing import Any
from app.db.models import PermissionLevel


CAPABILITY_RULES = [
    ("test", ["test", "pytest", "jest", "vitest", "failing", "regression", "unit test"]),
    ("coding", ["fix", "bug", "refactor", "implement", "update", "patch", "modify", "clean", "performance", "memory", "add", "write", "generate", "create", "remediate", "sonarqube", "sonarcloud"]),
    ("documentation", ["doc", "readme", "documentation", "comment", "guide"]),
    ("security", ["security", "vulnerability", "cve", "secret", "auth", "permission", "xss", "sql"]),
    ("auditor", ["review", "audit", "quality", "sonarqube", "duplicate", "architecture", "analyze", "fix", "test"]),
]

AMBIGUOUS_PHRASES = {
    "improve my api",
    "fix my code",
    "make it better",
    "optimize everything",
    "help me",
}


def analyze_request(
    prompt: str,
    repo_name: str,
    permission_level: PermissionLevel,
) -> dict[str, Any]:
    lowered = prompt.strip().lower()
    is_ambiguous = lowered in AMBIGUOUS_PHRASES or len(lowered.split()) < 3

    capabilities: list[str] = ["investigator", "planner"]
    for cap, keywords in CAPABILITY_RULES:
        if any(kw in lowered for kw in keywords) and cap not in capabilities:
            capabilities.append(cap)

    is_pure_doc = (
        "documentation" in capabilities
        and not any(kw in lowered for kw in ("fix", "bug", "refactor", "patch", "pytest", "unit test", "failing", "sonarqube", "sonarcloud", "security", "vulnerability"))
    )
    if is_pure_doc and "coding" in capabilities:
        capabilities.remove("coding")

    if "coding" in capabilities and "testing" not in capabilities:
        capabilities.append("testing")
    if "auditor" not in capabilities:
        capabilities.append("auditor")

    # Normalize naming
    normalized_caps = []
    for c in capabilities:
        mapped = "testing" if c == "test" else c
        if mapped not in normalized_caps:
            normalized_caps.append(mapped)

    modifies_code = any(c in normalized_caps for c in ("coding", "documentation"))
    if permission_level == PermissionLevel.READ_ONLY and modifies_code:
        risk_level = "medium"
        clarification = (
            "Repository permission is set to read-only. OWL will perform investigation and "
            "propose changes without modifying files unless you grant branch_modify permission."
        )
    elif permission_level in (PermissionLevel.MERGE, PermissionLevel.DEPLOY):
        risk_level = "high"
        clarification = None
    elif is_ambiguous:
        risk_level = "low"
        clarification = (
            "Your request is broad. OWL will start with a read-only investigation and "
            "produce an actionable improvement plan before making edits."
        )
    else:
        risk_level = "medium" if modifies_code else "low"
        clarification = None

    category = "testing" if "testing" in normalized_caps and "fix" in lowered else (
        "security" if "security" in normalized_caps else (
            "documentation" if "documentation" in normalized_caps and "coding" not in normalized_caps else (
                "refactoring" if "refactor" in lowered else "engineering"
            )
        )
    )

    steps = [
        {"key": "investigate", "title": f"Inspect {repo_name} codebase and gather evidence", "capability": "investigator"},
        {"key": "understand", "title": "Understand request & build execution plan", "capability": "planner"},
    ]

    if "security" in normalized_caps:
        steps.append({"key": "security_scan", "title": "Audit dependencies and security patterns", "capability": "security"})

    if "coding" in normalized_caps and permission_level != PermissionLevel.READ_ONLY:
        steps.append({"key": "code_changes", "title": "Implement minimal fix via Tirion", "capability": "coding"})
    elif "documentation" in normalized_caps and permission_level != PermissionLevel.READ_ONLY:
        steps.append({"key": "doc_changes", "title": "Update documentation via Tirion", "capability": "documentation"})

    if "testing" in normalized_caps:
        steps.append({"key": "run_tests", "title": "Execute automated test suite", "capability": "testing"})

    steps.append({"key": "quality_audit", "title": "Run SonarQube verification & Quality Gate", "capability": "auditor"})
    steps.append({"key": "final_report", "title": "Compile evidence-backed Trust Ledger report", "capability": "supervisor"})

    expected_changes = (
        ["No file modifications (read-only analysis)"]
        if permission_level == PermissionLevel.READ_ONLY or not modifies_code
        else [f"Targeted edits on isolated working branch in {repo_name}"]
    )

    risks = []
    if modifies_code:
        risks.append("Code modifications may introduce regressions if test coverage is incomplete.")
    if is_ambiguous:
        risks.append("Broad request scope; constrained to read-only analysis first.")
    if not risks:
        risks.append("Low risk read-only inspection.")

    verification_plan = []
    if "testing" in normalized_caps:
        verification_plan.append("Run repository test suite (pytest / npm test) and record exit code & counts.")
    verification_plan.append("Run SonarQube scan and evaluate Quality Gate status.")

    omega_spec = {
        "id": f"owl-workflow-{category}",
        "name": f"OWL {category.title()} Workflow",
        "steps": steps,
        "requiresApproval": modifies_code and permission_level != PermissionLevel.READ_ONLY,
    }

    return {
        "category": category,
        "objective": prompt.strip(),
        "scope": f"Repository `{repo_name}` (permission: {permission_level.value})",
        "clarification_needed": clarification,
        "required_capabilities": normalized_caps,
        "required_tools": [
            "git",
            "repo_reader",
            *(["tirion_cli"] if modifies_code and permission_level != PermissionLevel.READ_ONLY else []),
            *(["test_runner"] if "testing" in normalized_caps else []),
            "sonar_scanner",
        ],
        "expected_changes": expected_changes,
        "risks": risks,
        "risk_level": risk_level,
        "success_criteria": [
            "All planned steps complete or fail transparently with recorded evidence.",
            "No unapproved destructive operations executed.",
            *(["Test suite passes with 0 failures."] if "testing" in normalized_caps else []),
            "SonarQube analysis status accurately recorded.",
        ],
        "verification_plan": verification_plan,
        "steps": steps,
        "omega_workflow_spec": omega_spec,
    }

