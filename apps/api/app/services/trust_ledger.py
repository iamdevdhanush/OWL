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
    SonarAnalysis,
    Task,
    TaskEvent,
    TaskState,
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
) -> TaskEvent:
    event = TaskEvent(
        task_id=task_id,
        event_type=event_type,
        capability=capability,
        message=redact_secrets(message),
        payload_json=redact_payload(payload or {}),
    )
    db.add(event)
    await db.flush()
    return event


async def save_checkpoint(
    db: AsyncSession,
    task_id: str,
    workflow_id: str,
    state: TaskState,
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
        artifacts_json=redact_payload(artifacts or {}),
    )
    db.add(cp)
    await db.flush()
    return cp


async def generate_morning_report(db: AsyncSession, task: Task) -> Report:
    steps = (
        await db.execute(select(WorkflowStep).where(WorkflowStep.task_id == task.id).order_by(WorkflowStep.step_order))
    ).scalars().all()
    changes = (
        await db.execute(select(FileChange).where(FileChange.task_id == task.id))
    ).scalars().all()
    tests = (
        await db.execute(select(TestResult).where(TestResult.task_id == task.id))
    ).scalars().all()
    sonar = (
        await db.execute(select(SonarAnalysis).where(SonarAnalysis.task_id == task.id))
    ).scalars().all()
    approvals = (
        await db.execute(select(Approval).where(Approval.task_id == task.id))
    ).scalars().all()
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
        {"step": s.title, "capability": s.capability, "status": s.status.value, "error": s.error_text}
        for s in steps
        if s.status.value != "COMPLETED"
    ]
    pending_approvals = [
        {"id": a.id, "action": a.action_type, "description": a.description, "status": a.status.value}
        for a in approvals
        if a.status.value == "PENDING"
    ]

    report_data = {
        "task_id": task.id,
        "title": task.title,
        "request": task.prompt,
        "state": task.state.value,
        "verification_status": task.verification_status.value,
        "is_demo": task.is_demo,
        "completed_work": completed_work,
        "changes_made": [{"path": c.file_path, "type": c.change_type} for c in changes],
        "verification": {
            "tests": [
                {
                    "framework": t.framework,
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
        "recovery_events": [
            {"message": r.message, "at": r.created_at.isoformat()} for r in recovery_events
        ],
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }

    md_lines = [
        f"# OWL Morning Report — {task.title}",
        "",
        f"- **Task ID:** `{task.id}`",
        f"- **State:** `{task.state.value}`",
        f"- **Verification Status:** `{task.verification_status.value}`",
        "",
        "## Summary",
        task.result_summary or task.prompt,
        "",
        "## Completed Work",
        *([f"- [{w['capability']}] {w['step']}" for w in completed_work] or ["- None recorded."]),
        "",
        "## Changes Made",
        *([f"- `{c.file_path}` ({c.change_type})" for c in changes] or ["- No files modified."]),
        "",
        "## Verification",
    ]
    if tests:
        for t in tests:
            md_lines.append(
                f"- **Tests ({t.framework}):** {t.passed} passed, {t.failed} failed, {t.skipped} skipped (exit {t.exit_code})"
            )
    else:
        md_lines.append("- **Tests:** Not run")

    if sonar:
        for sa in sonar:
            md_lines.append(
                f"- **SonarQube ({sa.project_key}):** {sa.status.value} | Gate: `{sa.quality_gate_status}` | Bugs: {sa.bugs}, Vulnerabilities: {sa.vulnerabilities}, Smells: {sa.code_smells}"
            )
    else:
        md_lines.append("- **SonarQube:** Not run")

    md_lines.extend(["", "## Outstanding Issues"])
    md_lines.extend([f"- {o['step']} ({o['status']}): {o['error']}" for o in outstanding] or ["- None."])
    md_lines.extend(["", "## Required Attention"])
    md_lines.extend([f"- Approval `{p['action']}`: {p['description']}" for p in pending_approvals] or ["- None."])
    md_lines.extend(["", "## Recovery Events"])
    md_lines.extend([f"- {r.created_at.isoformat()}: {r.message}" for r in recovery_events] or ["- None."])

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

