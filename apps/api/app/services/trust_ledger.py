from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import redact_payload, redact_secrets
from app.db.models import (
    Approval,
    Checkpoint,
    FileChange,
    Report,
    Repository,
    SonarAnalysis,
    Task,
    TaskEvent,
    TestResult,
    VerificationStatus,
    WorkflowStep,
)


async def record_event(
    db: AsyncSession,
    task_id: str,
    event_type: str,
    message: str,
    capability: str = "supervisor",
    payload: dict[str, Any] | None = None,
    extra_secrets: list[str] | None = None,
) -> TaskEvent:
    event = TaskEvent(
        task_id=task_id,
        event_type=event_type,
        capability=capability,
        message=redact_secrets(message, extra_secrets),
        payload_json=redact_payload(payload or {}, extra_secrets),
    )
    db.add(event)
    await db.flush()
    return event


async def save_checkpoint(
    db: AsyncSession,
    task_id: str,
    workflow_id: str,
    state: Any,
    completed_steps: list[str],
    pending_steps: list[str],
    active_capability: str = "",
    git_ref: str = "",
    verification_status: VerificationStatus = VerificationStatus.NOT_RUN,
    retry_info: dict[str, Any] | None = None,
    artifacts: dict[str, Any] | None = None,
) -> Checkpoint:
    cp = Checkpoint(
        task_id=task_id,
        workflow_id=workflow_id,
        state=state,
        completed_steps=completed_steps,
        pending_steps=pending_steps,
        active_capability=active_capability,
        git_ref=git_ref,
        verification_status=verification_status,
        retry_info=retry_info or {},
        artifacts_json=artifacts or {},
    )
    db.add(cp)
    await db.flush()
    return cp


async def generate_morning_report(db: AsyncSession, task: Task) -> Report:
    repo = (await db.execute(select(Repository).where(Repository.id == task.repository_id))).scalar_one_or_none()
    steps = (
        await db.execute(select(WorkflowStep).where(WorkflowStep.task_id == task.id).order_by(WorkflowStep.step_order))
    ).scalars().all()
    changes = (await db.execute(select(FileChange).where(FileChange.task_id == task.id))).scalars().all()
    tests = (await db.execute(select(TestResult).where(TestResult.task_id == task.id))).scalars().all()
    sonar = (await db.execute(select(SonarAnalysis).where(SonarAnalysis.task_id == task.id))).scalars().all()
    approvals = (await db.execute(select(Approval).where(Approval.task_id == task.id))).scalars().all()
    recovery_events = (
        await db.execute(
            select(TaskEvent).where(TaskEvent.task_id == task.id, TaskEvent.event_type == "workflow_recovered")
        )
    ).scalars().all()

    completed_work = [
        {"step": s.title, "capability": s.capability, "status": s.status.value}
        for s in steps
        if s.status.value == "COMPLETED"
    ]
    outstanding = [
        {
            "step": s.title,
            "capability": s.capability,
            "status": s.status.value,
            "error": s.error_text or (s.output_json or {}).get("message", ""),
        }
        for s in steps
        if s.status.value != "COMPLETED"
    ]
    pending_approvals = [
        {"id": a.id, "action": a.action_type, "description": a.description, "status": a.status.value}
        for a in approvals
        if a.status.value == "PENDING"
    ]

    findings: list[dict[str, Any]] = []
    repo_profiles: list[str] = []
    for s in steps:
        out = s.output_json or {}
        if isinstance(out.get("repo_profile"), str) and out["repo_profile"]:
            repo_profiles.append(out["repo_profile"])
        if isinstance(out.get("findings"), list):
            findings.extend(out["findings"])
        if isinstance(out.get("selected_issue"), dict):
            iss = out["selected_issue"]
            findings.append(
                {
                    "severity": iss.get("severity", "MAJOR"),
                    "file": iss.get("component", ""),
                    "line": iss.get("line"),
                    "description": f"[{iss.get('rule', 'issue')}] {iss.get('message', '')}",
                }
            )

    duration_s = None
    if task.started_at and task.completed_at:
        s_at = task.started_at if task.started_at.tzinfo else task.started_at.replace(tzinfo=timezone.utc)
        c_at = task.completed_at if task.completed_at.tzinfo else task.completed_at.replace(tzinfo=timezone.utc)
        duration_s = round((c_at - s_at).total_seconds(), 1)

    recommendations: list[str] = []
    if pending_approvals:
        recommendations.append("Review and approve/reject pending human authorization requests in Tasks.")
    if any(t.failed > 0 or (t.exit_code is not None and t.exit_code != 0) for t in tests):
        recommendations.append("Inspect failing test output and re-run verification after fixes.")
    if not tests and task.permission_level.value != "read_only":
        recommendations.append("Run the isolated Docker test suite before merging changes.")
    if not sonar:
        recommendations.append("Configure SonarQube / SonarCloud credentials to enable automated quality gate checks.")
    if changes and task.working_branch:
        recommendations.append(f"Review Git diff on isolated branch `{task.working_branch}` before merging into `{task.branch}`.")
    if not recommendations:
        recommendations.append("All executed checks passed; review the Trust Ledger and merge when ready.")

    report_data = {
        "task_id": task.id,
        "title": task.title,
        "request": task.prompt,
        "repository": repo.name if repo else task.repository_id,
        "working_branch": task.working_branch or task.branch,
        "base_commit_sha": task.base_commit_sha,
        "started_at": task.started_at.isoformat() if task.started_at else None,
        "completed_at": task.completed_at.isoformat() if task.completed_at else None,
        "duration_seconds": duration_s,
        "state": task.state.value,
        "verification_status": task.verification_status.value,
        "is_demo": task.is_demo,
        "investigation_findings": findings,
        "completed_work": completed_work,
        "changes_made": [{"path": c.file_path, "type": c.change_type} for c in changes],
        "verification": {
            "tests": [
                {
                    "framework": t.framework,
                    "command": t.command,
                    "passed": t.passed,
                    "failed": t.failed,
                    "skipped": t.skipped,
                    "exit_code": t.exit_code,
                }
                for t in tests
            ],
            "sonarqube": [
                {
                    "project_key": sa.project_key,
                    "status": sa.status.value,
                    "quality_gate": sa.quality_gate_status,
                    "bugs": sa.bugs,
                    "vulnerabilities": sa.vulnerabilities,
                    "code_smells": sa.code_smells,
                }
                for sa in sonar
            ],
        },
        "outstanding_issues": outstanding,
        "required_attention": pending_approvals,
        "recovery_events": [{"message": r.message, "at": r.created_at.isoformat()} for r in recovery_events],
        "recommendations": recommendations,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }

    md_lines = [
        f"# OWL Morning Report — {task.title}",
        "",
        f"- **Job ID:** `{task.id}`",
        f"- **Repository:** `{report_data['repository']}`",
        f"- **State:** `{task.state.value}`",
        f"- **Verification Status:** `{task.verification_status.value}`",
        "",
        "## Job Summary",
        f"- **Request:** {task.prompt}",
        f"- **Start Time:** `{report_data['started_at'] or 'NOT_STARTED'}`",
        f"- **Completion Time:** `{report_data['completed_at'] or 'IN_PROGRESS'}`",
        f"- **Total Duration:** `{f'{duration_s}s' if duration_s is not None else 'N/A'}`",
        "",
        "## Investigation",
    ]
    if repo_profiles:
        for prof in repo_profiles:
            md_lines.append(f"- **Repository Profile:** {prof}")
    if findings:
        for f in findings[:15]:
            loc = f"{f.get('file', '')}:{f.get('line')}" if f.get("line") else f.get("file", "repo")
            md_lines.append(f"- **[{f.get('severity', 'INFO')}]** `{loc}` — {f.get('description', '')}")
    elif not repo_profiles:
        md_lines.append("- No defects or anomalies recorded during investigation.")

    md_lines.extend(
        [
            "",
            "## Implementation",
            f"- **Working Branch:** `{task.working_branch or task.branch}`",
            f"- **Base Commit:** `{task.base_commit_sha or 'N/A'}`",
            *([f"- Completed `{w['capability']}`: {w['step']}" for w in completed_work] or ["- No implementation steps completed."]),
            *([f"- Modified `{c.file_path}` ({c.change_type})" for c in changes] or ["- No files modified."]),
            "",
            "## Testing",
        ]
    )
    if tests:
        for t in tests:
            md_lines.append(
                f"- **Tests ({t.framework}):** `{t.command}` — {t.passed} passed, {t.failed} failed, {t.skipped} skipped (exit {t.exit_code})"
            )
    else:
        md_lines.append("- **Tests:** NOT RUN")

    md_lines.extend(["", "## Verification"])
    if sonar:
        for sa in sonar:
            md_lines.append(
                f"- **SonarQube ({sa.project_key}):** {sa.status.value} | Gate: `{sa.quality_gate_status}` | Bugs: {sa.bugs}, Vulnerabilities: {sa.vulnerabilities}, Smells: {sa.code_smells}"
            )
    else:
        md_lines.append("- **SonarQube:** NOT RUN")

    md_lines.extend(["", "## Failures and Blockers"])
    if outstanding or pending_approvals:
        md_lines.extend([f"- {o['step']} ({o['status']}): {o['error']}" for o in outstanding])
        md_lines.extend([f"- Approval `{p['action']}` required: {p['description']}" for p in pending_approvals])
    else:
        md_lines.append("- None.")

    md_lines.extend(["", "## Recovery Events"])
    md_lines.extend([f"- {r.created_at.isoformat()}: {r.message}" for r in recovery_events] or ["- None."])

    md_lines.extend(["", "## Recommendations"])
    md_lines.extend([f"- {rec}" for rec in recommendations])

    markdown = "\n".join(md_lines)
    existing = (await db.execute(select(Report).where(Report.task_id == task.id))).scalar_one_or_none()
    if existing:
        existing.summary = task.result_summary or task.prompt
        existing.report_json = report_data
        existing.markdown_content = markdown
        return existing

    report = Report(
        task_id=task.id,
        summary=task.result_summary or task.prompt,
        report_json=report_data,
        markdown_content=markdown,
    )
    db.add(report)
    await db.flush()
    return report
