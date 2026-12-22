import asyncio
import json
import shutil
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse
from sqlalchemy import desc, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sse_starlette.sse import EventSourceResponse

from app.api.deps import get_current_user, verify_runner_token
from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    encrypt_secret,
    hash_password,
    redact_secrets,
    verify_password,
)
from app.db.models import (
    Approval,
    ApprovalStatus,
    AuditLog,
    Checkpoint,
    FileChange,
    PermissionLevel,
    ProviderConfiguration,
    Report,
    Repository,
    Runner,
    SonarAnalysis,
    StepStatus,
    Task,
    TaskEvent,
    TaskPlan,
    TaskState,
    TestResult,
    User,
    VerificationStatus,
    WorkflowStep,
)
from app.db.session import AsyncSessionLocal, get_db
from app.schemas import (
    ApprovalDecision,
    CheckpointIngest,
    FileChangesIngest,
    ProviderConfigCreate,
    RepositoryCreate,
    RepositoryPermissionUpdate,
    RunnerApprovalRequest,
    RunnerEventIngest,
    RunnerRegister,
    TaskActionResponse,
    TaskCreate,
    TokenResponse,
    UserCreate,
    UserLogin,
    VerificationIngest,
)
from app.services.planner import analyze_request
from app.services.trust_ledger import generate_morning_report, record_event, save_checkpoint

router = APIRouter()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _iso_utc(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


def _serialize_task(task: Task, repo_name: str | None = None) -> dict[str, Any]:
    return {
        "id": task.id,
        "title": task.title,
        "prompt": task.prompt,
        "category": task.category,
        "repository_id": task.repository_id,
        "repository_name": repo_name or (task.repository.name if task.repository else ""),
        "branch": task.branch,
        "working_branch": task.working_branch,
        "base_commit_sha": task.base_commit_sha,
        "permission_level": task.permission_level.value,
        "execution_mode": task.execution_mode,
        "state": task.state.value,
        "verification_status": task.verification_status.value,
        "risk_level": task.risk_level,
        "current_agent": task.current_agent,
        "last_heartbeat_at": _iso_utc(task.last_heartbeat_at),
        "max_duration_seconds": task.max_duration_seconds,
        "selected_capabilities": task.selected_capabilities,
        "understanding": task.understanding_json,
        "result_summary": task.result_summary,
        "error_message": task.error_message,
        "is_demo": task.is_demo,
        "started_at": _iso_utc(task.started_at),
        "completed_at": _iso_utc(task.completed_at),
        "created_at": _iso_utc(task.created_at),
    }


# ---------------------------------------------------------------------------
# Health & Diagnostics
# ---------------------------------------------------------------------------
@router.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    settings = get_settings()
    runners = (await db.execute(select(Runner))).scalars().all()
    online_runners = [r for r in runners if r.status in ("online", "busy")]

    tirion_path = shutil.which("tirion")
    node_path = shutil.which("node")
    sonar_scanner_path = shutil.which("sonar-scanner")

    sonar_reachable = False
    if settings.sonar_host_url:
        try:
            async with httpx.AsyncClient(timeout=0.4) as client:
                resp = await client.get(f"{settings.sonar_host_url.rstrip('/')}/api/system/status")
                sonar_reachable = resp.status_code == 200
        except Exception:
            sonar_reachable = False

    return {
        "status": "ok",
        "environment": settings.owl_env,
        "database": "connected",
        "runner_count": len(runners),
        "online_runners": len(online_runners),
        "diagnostics": {
            "runner": "online" if online_runners else "offline",
            "omega_runtime": "available" if node_path else "missing_node",
            "tirion_cli": "available" if tirion_path else "not_installed",
            "sonar_scanner": "available" if sonar_scanner_path else "not_installed",
            "sonarqube_server": "reachable" if sonar_reachable else "unreachable",
            "model_provider": "configured" if (settings.openai_api_key or settings.anthropic_api_key) else "unconfigured",
        },
    }


# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------
@router.post("/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: UserCreate, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    existing = (await db.execute(select(User).where(User.email == payload.email.lower()))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(
        email=payload.email.lower(),
        name=payload.name.strip(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    token = create_access_token(user.id)
    return TokenResponse(access_token=token, user={"id": user.id, "email": user.email, "name": user.name})


@router.post("/auth/login", response_model=TokenResponse)
async def login(payload: UserLogin, db: AsyncSession = Depends(get_db)) -> TokenResponse:
    user = (await db.execute(select(User).where(User.email == payload.email.lower()))).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    token = create_access_token(user.id)
    return TokenResponse(access_token=token, user={"id": user.id, "email": user.email, "name": user.name})


@router.get("/auth/me")
async def me(current_user: User = Depends(get_current_user)) -> dict[str, Any]:
    return {"id": current_user.id, "email": current_user.email, "name": current_user.name}


# ---------------------------------------------------------------------------
# Repositories
# ---------------------------------------------------------------------------
@router.get("/repositories")
async def list_repositories(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    repos = (
        await db.execute(select(Repository).where(Repository.owner_id == current_user.id).order_by(desc(Repository.created_at)))
    ).scalars().all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "owner_name": r.owner_name,
            "source_type": r.source_type,
            "local_path": r.local_path,
            "remote_url": r.remote_url,
            "default_branch": r.default_branch,
            "permission_level": r.permission_level.value,
            "connection_status": r.connection_status,
            "is_demo": r.is_demo,
            "last_synced_at": r.last_synced_at.isoformat() if r.last_synced_at else None,
        }
        for r in repos
    ]


@router.post("/repositories", status_code=status.HTTP_201_CREATED)
async def create_repository(
    payload: RepositoryCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    if payload.source_type == "local" and payload.local_path:
        resolved = Path(payload.local_path).resolve()
        if not resolved.exists():
            raise HTTPException(status_code=400, detail=f"Local path does not exist: {resolved}")
        local_path = str(resolved)
    else:
        local_path = payload.local_path

    repo = Repository(
        owner_id=current_user.id,
        name=payload.name.strip(),
        owner_name=payload.owner_name.strip(),
        source_type=payload.source_type,
        local_path=local_path,
        remote_url=payload.remote_url,
        default_branch=payload.default_branch,
        permission_level=payload.permission_level,
        is_demo=payload.is_demo,
        last_synced_at=_utcnow(),
    )
    db.add(repo)
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="repository.connected",
            resource_type="repository",
            resource_id=repo.id,
            details_json={"name": repo.name, "permission_level": repo.permission_level.value},
        )
    )
    await db.commit()
    await db.refresh(repo)
    return {"id": repo.id, "name": repo.name, "permission_level": repo.permission_level.value}


@router.patch("/repositories/{repo_id}/permissions")
async def update_repository_permissions(
    repo_id: str,
    payload: RepositoryPermissionUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    repo = (
        await db.execute(select(Repository).where(Repository.id == repo_id, Repository.owner_id == current_user.id))
    ).scalar_one_or_none()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")
    repo.permission_level = payload.permission_level
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="repository.permission_updated",
            resource_type="repository",
            resource_id=repo.id,
            details_json={"permission_level": payload.permission_level.value},
        )
    )
    await db.commit()
    return {"id": repo.id, "permission_level": repo.permission_level.value}


@router.delete("/repositories/{repo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_repository(
    repo_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    repo = (
        await db.execute(select(Repository).where(Repository.id == repo_id, Repository.owner_id == current_user.id))
    ).scalar_one_or_none()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")
    await db.delete(repo)
    await db.commit()


# ---------------------------------------------------------------------------
# Tasks & Planning
# ---------------------------------------------------------------------------
@router.get("/tasks")
async def list_tasks(
    state: TaskState | None = Query(default=None),
    limit: int = Query(default=50, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    stmt = (
        select(Task, Repository.name)
        .join(Repository, Task.repository_id == Repository.id)
        .where(Task.user_id == current_user.id)
    )
    if state:
        stmt = stmt.where(Task.state == state)
    stmt = stmt.order_by(desc(Task.created_at)).limit(limit).offset(offset)
    rows = (await db.execute(stmt)).all()
    return [_serialize_task(task, repo_name) for task, repo_name in rows]


@router.post("/tasks", status_code=status.HTTP_201_CREATED)
async def create_task(
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    repo = (
        await db.execute(
            select(Repository).where(Repository.id == payload.repository_id, Repository.owner_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found")

    # Enforce least privilege: task cannot exceed repository permission
    perm_order = [
        PermissionLevel.READ_ONLY,
        PermissionLevel.BRANCH_MODIFY,
        PermissionLevel.PR_CREATE,
        PermissionLevel.MERGE,
        PermissionLevel.DEPLOY,
    ]
    effective_perm = (
        payload.permission_level
        if perm_order.index(payload.permission_level) <= perm_order.index(repo.permission_level)
        else repo.permission_level
    )

    understanding = analyze_request(payload.prompt, repo.name, effective_perm)
    title = payload.prompt.strip().splitlines()[0][:80]

    task = Task(
        user_id=current_user.id,
        repository_id=repo.id,
        title=title,
        prompt=payload.prompt.strip(),
        category=understanding["category"],
        branch=payload.branch or repo.default_branch,
        working_branch=f"owl/{title[:24].lower().replace(' ', '-')}",
        permission_level=effective_perm,
        execution_mode=payload.execution_mode,
        require_approval_before_modify=payload.require_approval_before_modify,
        max_duration_seconds=payload.max_duration_seconds,
        is_demo=payload.is_demo or repo.is_demo,
        state=TaskState.PLANNING,
        risk_level=understanding["risk_level"],
        understanding_json=understanding,
        selected_capabilities=understanding["required_capabilities"],
    )
    db.add(task)
    await db.flush()

    plan = TaskPlan(
        task_id=task.id,
        objective=understanding["objective"],
        scope=understanding["scope"],
        expected_changes=understanding["expected_changes"],
        required_capabilities=understanding["required_capabilities"],
        required_tools=understanding["required_tools"],
        risks=understanding["risks"],
        success_criteria=understanding["success_criteria"],
        verification_plan=understanding["verification_plan"],
        omega_workflow_spec=understanding["omega_workflow_spec"],
    )
    db.add(plan)

    for idx, step_def in enumerate(understanding["steps"], start=1):
        db.add(
            WorkflowStep(
                task_id=task.id,
                step_key=step_def["key"],
                step_order=idx,
                title=step_def["title"],
                capability=step_def["capability"],
                status=StepStatus.PENDING,
                idempotency_key=f"{task.id}:{step_def['key']}",
            )
        )

    await record_event(
        db,
        task.id,
        "task_created",
        f"Task understood and planned with capabilities: {', '.join(understanding['required_capabilities'])}",
        capability="planner",
        payload={"category": understanding["category"], "risk_level": understanding["risk_level"]},
    )
    await save_checkpoint(
        db,
        task_id=task.id,
        workflow_id=understanding["omega_workflow_spec"]["id"],
        state=TaskState.PLANNING,
        completed_steps=[],
        pending_steps=[s["key"] for s in understanding["steps"]],
    )
    await db.commit()
    await db.refresh(task)
    return _serialize_task(task, repo.name)


@router.get("/tasks/{task_id}")
async def get_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    repo = (await db.execute(select(Repository).where(Repository.id == task.repository_id))).scalar_one()
    steps = (
        await db.execute(select(WorkflowStep).where(WorkflowStep.task_id == task.id).order_by(WorkflowStep.step_order))
    ).scalars().all()
    changes = (await db.execute(select(FileChange).where(FileChange.task_id == task.id))).scalars().all()
    checkpoints = (
        await db.execute(select(Checkpoint).where(Checkpoint.task_id == task.id).order_by(desc(Checkpoint.created_at)))
    ).scalars().all()
    approvals = (await db.execute(select(Approval).where(Approval.task_id == task.id))).scalars().all()

    data = _serialize_task(task, repo.name)
    data["steps"] = [
        {
            "id": s.id,
            "step_key": s.step_key,
            "step_order": s.step_order,
            "title": s.title,
            "capability": s.capability,
            "status": s.status.value,
            "retry_count": s.retry_count,
            "output": s.output_json,
            "evidence": s.evidence_json,
            "error_text": s.error_text,
            "started_at": s.started_at.isoformat() if s.started_at else None,
            "ended_at": s.ended_at.isoformat() if s.ended_at else None,
        }
        for s in steps
    ]
    data["file_changes"] = [
        {"id": c.id, "file_path": c.file_path, "change_type": c.change_type, "diff_text": c.diff_text}
        for c in changes
    ]
    data["checkpoints"] = [
        {
            "id": cp.id,
            "state": cp.state.value,
            "completed_steps": cp.completed_steps,
            "pending_steps": cp.pending_steps,
            "git_ref": cp.git_ref,
            "created_at": cp.created_at.isoformat(),
        }
        for cp in checkpoints[:10]
    ]
    data["approvals"] = [
        {
            "id": a.id,
            "action_type": a.action_type,
            "description": a.description,
            "status": a.status.value,
            "created_at": a.created_at.isoformat(),
        }
        for a in approvals
    ]
    return data


@router.post("/tasks/{task_id}/start", response_model=TaskActionResponse)
async def start_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TaskActionResponse:
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.state not in (TaskState.PLANNING, TaskState.CREATED, TaskState.PAUSED, TaskState.READY):
        raise HTTPException(status_code=400, detail=f"Cannot start task from state {task.state.value}")

    task.state = TaskState.READY
    if not task.started_at:
        task.started_at = _utcnow()
    await record_event(db, task.id, "task_queued", "Task marked READY for execution runner.")
    await db.commit()
    return TaskActionResponse(task_id=task.id, state=task.state, message="Task queued for runner")


@router.post("/tasks/{task_id}/pause", response_model=TaskActionResponse)
async def pause_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TaskActionResponse:
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task.state = TaskState.PAUSED
    await record_event(db, task.id, "task_paused", "Task paused by user.")
    await db.commit()
    return TaskActionResponse(task_id=task.id, state=task.state, message="Task paused")


@router.post("/tasks/{task_id}/resume", response_model=TaskActionResponse)
async def resume_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TaskActionResponse:
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.state not in (TaskState.PAUSED, TaskState.RECOVERING):
        raise HTTPException(status_code=400, detail=f"Cannot resume task from state {task.state.value}")
    task.state = TaskState.READY
    await record_event(db, task.id, "task_resumed", "Task resumed by user.")
    await db.commit()
    return TaskActionResponse(task_id=task.id, state=task.state, message="Task resumed")


@router.post("/tasks/{task_id}/cancel", response_model=TaskActionResponse)
async def cancel_task(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TaskActionResponse:
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task.state = TaskState.CANCELLED
    task.completed_at = _utcnow()
    await record_event(db, task.id, "task_cancelled", "Task cancelled by user.")
    await db.commit()
    return TaskActionResponse(task_id=task.id, state=task.state, message="Task cancelled")


# ---------------------------------------------------------------------------
# Events (REST + SSE Stream)
# ---------------------------------------------------------------------------
@router.get("/tasks/{task_id}/events")
async def get_task_events(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    events = (
        await db.execute(select(TaskEvent).where(TaskEvent.task_id == task_id).order_by(TaskEvent.created_at))
    ).scalars().all()
    return [
        {
            "id": e.id,
            "event_type": e.event_type,
            "capability": e.capability,
            "message": e.message,
            "payload": e.payload_json,
            "created_at": _iso_utc(e.created_at),
        }
        for e in events
    ]


@router.get("/tasks/{task_id}/stream")
async def stream_task_events(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> EventSourceResponse:
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    async def event_generator():
        seen_ids: set[str] = set()
        while True:
            async with AsyncSessionLocal() as session:
                events = (
                    await session.execute(
                        select(TaskEvent).where(TaskEvent.task_id == task_id).order_by(TaskEvent.created_at)
                    )
                ).scalars().all()
                for e in events:
                    if e.id not in seen_ids:
                        seen_ids.add(e.id)
                        yield {
                            "event": "task_event",
                            "data": json.dumps(
                                {
                                    "id": e.id,
                                    "event_type": e.event_type,
                                    "capability": e.capability,
                                    "message": e.message,
                                    "payload": e.payload_json,
                                    "created_at": _iso_utc(e.created_at),
                                }
                            ),
                        }
                current_task = (await session.execute(select(Task).where(Task.id == task_id))).scalar_one_or_none()
                if current_task and current_task.state in (
                    TaskState.COMPLETED,
                    TaskState.FAILED,
                    TaskState.CANCELLED,
                ):
                    yield {"event": "task_terminal", "data": json.dumps({"state": current_task.state.value})}
                    break
            await asyncio.sleep(1.0)

    return EventSourceResponse(event_generator())


# ---------------------------------------------------------------------------
# Verification & Reports
# ---------------------------------------------------------------------------
@router.get("/tasks/{task_id}/verification")
async def get_task_verification(
    task_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    tests = (await db.execute(select(TestResult).where(TestResult.task_id == task_id))).scalars().all()
    sonar = (await db.execute(select(SonarAnalysis).where(SonarAnalysis.task_id == task_id))).scalars().all()
    return {
        "task_id": task.id,
        "verification_status": task.verification_status.value,
        "tests": [
            {
                "id": t.id,
                "framework": t.framework,
                "command": t.command,
                "passed": t.passed,
                "failed": t.failed,
                "skipped": t.skipped,
                "exit_code": t.exit_code,
                "raw_output": t.raw_output,
                "created_at": t.created_at.isoformat(),
            }
            for t in tests
        ],
        "sonarqube": [
            {
                "id": s.id,
                "project_key": s.project_key,
                "ce_task_id": s.ce_task_id,
                "status": s.status.value,
                "quality_gate_status": s.quality_gate_status,
                "bugs": s.bugs,
                "vulnerabilities": s.vulnerabilities,
                "code_smells": s.code_smells,
                "security_hotspots": s.security_hotspots,
                "findings": s.findings_json,
                "created_at": s.created_at.isoformat(),
            }
            for s in sonar
        ],
    }


@router.get("/tasks/{task_id}/report")
async def get_task_report(
    task_id: str,
    format: str = Query(default="json"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    task = (
        await db.execute(select(Task).where(Task.id == task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    report = (await db.execute(select(Report).where(Report.task_id == task_id))).scalar_one_or_none()
    if not report:
        report = await generate_morning_report(db, task)
        await db.commit()
    if format == "markdown":
        return PlainTextResponse(report.markdown_content, media_type="text/markdown")
    return {
        "id": report.id,
        "task_id": report.task_id,
        "summary": report.summary,
        "report": report.report_json,
        "markdown": report.markdown_content,
        "created_at": report.created_at.isoformat(),
    }


# ---------------------------------------------------------------------------
# Approvals
# ---------------------------------------------------------------------------
@router.get("/approvals")
async def list_approvals(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    rows = (
        await db.execute(
            select(Approval, Task.title)
            .join(Task, Approval.task_id == Task.id)
            .where(Task.user_id == current_user.id)
            .order_by(desc(Approval.created_at))
        )
    ).all()
    return [
        {
            "id": a.id,
            "task_id": a.task_id,
            "task_title": title,
            "action_type": a.action_type,
            "description": a.description,
            "status": a.status.value,
            "created_at": a.created_at.isoformat(),
        }
        for a, title in rows
    ]


@router.post("/approvals/{approval_id}/decide")
async def decide_approval(
    approval_id: str,
    payload: ApprovalDecision,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    approval = (await db.execute(select(Approval).where(Approval.id == approval_id))).scalar_one_or_none()
    if not approval:
        raise HTTPException(status_code=404, detail="Approval not found")
    task = (
        await db.execute(select(Task).where(Task.id == approval.task_id, Task.user_id == current_user.id))
    ).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=403, detail="Not authorized")

    approval.status = payload.decision
    approval.decided_by = current_user.email
    approval.decision_note = payload.note
    approval.decided_at = _utcnow()

    if payload.decision == ApprovalStatus.APPROVED and task.state == TaskState.WAITING_FOR_APPROVAL:
        task.state = TaskState.READY
    elif payload.decision == ApprovalStatus.REJECTED and task.state == TaskState.WAITING_FOR_APPROVAL:
        task.state = TaskState.CANCELLED
        task.completed_at = _utcnow()

    await record_event(
        db,
        task.id,
        "approval_decided",
        f"Approval {approval.action_type}: {payload.decision.value}",
        payload={"note": payload.note},
    )
    await db.commit()
    return {"id": approval.id, "status": approval.status.value, "task_state": task.state.value}


# ---------------------------------------------------------------------------
# Providers & Runners
# ---------------------------------------------------------------------------
@router.get("/providers")
async def list_providers(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    configs = (
        await db.execute(select(ProviderConfiguration).where(ProviderConfiguration.user_id == current_user.id))
    ).scalars().all()
    return [
        {
            "id": c.id,
            "provider_name": c.provider_name,
            "model_id": c.model_id,
            "base_url": c.base_url,
            "has_api_key": bool(c.encrypted_api_key),
            "supports_tool_calling": c.supports_tool_calling,
            "is_default": c.is_default,
            "last_status": c.last_status,
        }
        for c in configs
    ]


@router.post("/providers", status_code=status.HTTP_201_CREATED)
async def create_provider(
    payload: ProviderConfigCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    cfg = ProviderConfiguration(
        user_id=current_user.id,
        provider_name=payload.provider_name,
        model_id=payload.model_id,
        base_url=payload.base_url,
        encrypted_api_key=encrypt_secret(payload.api_key) if payload.api_key else "",
        is_default=payload.is_default,
        last_status="configured",
    )
    db.add(cfg)
    await db.commit()
    await db.refresh(cfg)
    return {"id": cfg.id, "provider_name": cfg.provider_name, "model_id": cfg.model_id}


@router.get("/runners")
async def list_runners(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    runners = (await db.execute(select(Runner))).scalars().all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "mode": r.mode,
            "sandbox_mode": r.sandbox_mode,
            "status": r.status,
            "capabilities": r.capabilities_json,
            "diagnostics": r.diagnostics_json,
            "last_heartbeat_at": r.last_heartbeat_at.isoformat() if r.last_heartbeat_at else None,
        }
        for r in runners
    ]


# ---------------------------------------------------------------------------
# Runner Internal Endpoints (Authenticated via X-Runner-Token)
# ---------------------------------------------------------------------------
@router.post("/runner/register", dependencies=[Depends(verify_runner_token)])
async def runner_register(payload: RunnerRegister, db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    runner = (await db.execute(select(Runner).where(Runner.name == payload.name))).scalar_one_or_none()
    if not runner:
        runner = Runner(name=payload.name)
        db.add(runner)
    runner.mode = payload.mode
    runner.sandbox_mode = payload.sandbox_mode
    runner.capabilities_json = payload.capabilities
    runner.diagnostics_json = payload.diagnostics
    runner.status = "online"
    runner.last_heartbeat_at = _utcnow()
    await db.commit()
    await db.refresh(runner)
    return {"runner_id": runner.id, "status": runner.status}


ACTIVE_EXEC_STATES = [
    TaskState.RUNNING,
    TaskState.INVESTIGATING,
    TaskState.PLANNING,
    TaskState.EXECUTING,
    TaskState.TESTING,
    TaskState.VERIFYING,
]


async def reconcile_stale_tasks(db: AsyncSession) -> int:
    """Transition orphaned active tasks with expired leases to RECOVERING."""
    now = _utcnow()
    stale_tasks = (
        await db.execute(
            select(Task).where(
                Task.state.in_(ACTIVE_EXEC_STATES),
                (Task.lease_expires_at.is_(None)) | (Task.lease_expires_at < now),
            )
        )
    ).scalars().all()
    count = 0
    for task in stale_tasks:
        task.state = TaskState.RECOVERING
        task.lease_expires_at = None
        await record_event(
            db,
            task.id,
            "workflow_recovered",
            "Detected interrupted job with expired lease; transitioned to RECOVERING.",
            capability="supervisor",
        )
        count += 1
    if count:
        await db.commit()
    return count


@router.get("/runner/next-task", dependencies=[Depends(verify_runner_token)])
async def runner_next_task(runner_name: str = Query(...), db: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    await reconcile_stale_tasks(db)
    runner = (await db.execute(select(Runner).where(Runner.name == runner_name))).scalar_one_or_none()
    if runner:
        runner.last_heartbeat_at = _utcnow()

    # Recover interrupted RECOVERING tasks or claim READY tasks
    task = (
        await db.execute(
            select(Task)
            .where(Task.state.in_([TaskState.READY, TaskState.RECOVERING]))
            .order_by(Task.created_at)
            .limit(1)
        )
    ).scalar_one_or_none()

    if not task:
        await db.commit()
        return {"task": None}

    is_recovery = task.state == TaskState.RECOVERING
    # Atomic claim to prevent two concurrent runners from claiming the same task
    claim_res = await db.execute(
        update(Task)
        .where(Task.id == task.id, Task.state.in_([TaskState.READY, TaskState.RECOVERING]))
        .values(
            state=TaskState.RUNNING,
            started_at=task.started_at or _utcnow(),
            lease_expires_at=_utcnow() + timedelta(seconds=30),
            runner_id=runner.id if runner else None,
        )
    )
    if claim_res.rowcount != 1:
        await db.rollback()
        return {"task": None}

    repo = (await db.execute(select(Repository).where(Repository.id == task.repository_id))).scalar_one()
    plan = (await db.execute(select(TaskPlan).where(TaskPlan.task_id == task.id))).scalar_one_or_none()
    steps = (
        await db.execute(select(WorkflowStep).where(WorkflowStep.task_id == task.id).order_by(WorkflowStep.step_order))
    ).scalars().all()
    latest_cp = (
        await db.execute(
            select(Checkpoint).where(Checkpoint.task_id == task.id).order_by(desc(Checkpoint.created_at)).limit(1)
        )
    ).scalar_one_or_none()
    approvals = (
        await db.execute(select(Approval).where(Approval.task_id == task.id))
    ).scalars().all()

    if runner:
        runner.status = "busy"
    await record_event(
        db,
        task.id,
        "workflow_recovered" if is_recovery else "runner_claimed",
        f"Runner `{runner_name}` {'resumed RECOVERING' if is_recovery else 'claimed'} task.",
    )
    await db.commit()

    return {
        "task": {
            "id": task.id,
            "title": task.title,
            "prompt": task.prompt,
            "category": task.category,
            "branch": task.branch,
            "working_branch": task.working_branch,
            "permission_level": task.permission_level.value,
            "require_approval_before_modify": task.require_approval_before_modify,
            "max_duration_seconds": task.max_duration_seconds,
            "max_retries": task.max_retries,
            "max_file_modifications": task.max_file_modifications,
            "is_demo": task.is_demo,
            "is_recovery": is_recovery,
            "repository": {
                "id": repo.id,
                "name": repo.name,
                "source_type": repo.source_type,
                "local_path": repo.local_path,
                "remote_url": repo.remote_url,
                "default_branch": repo.default_branch,
            },
            "omega_workflow_spec": plan.omega_workflow_spec if plan else {},
            "steps": [
                {
                    "step_key": s.step_key,
                    "title": s.title,
                    "capability": s.capability,
                    "status": s.status.value,
                    "idempotency_key": s.idempotency_key,
                }
                for s in steps
            ],
            "approvals": [
                {
                    "id": a.id,
                    "action_type": a.action_type,
                    "status": a.status.value,
                }
                for a in approvals
            ],
            "latest_checkpoint": {
                "completed_steps": latest_cp.completed_steps if latest_cp else [],
                "pending_steps": latest_cp.pending_steps if latest_cp else [],
                "git_ref": latest_cp.git_ref if latest_cp else "",
            },
        }
    }


@router.post("/runner/tasks/{task_id}/heartbeat", dependencies=[Depends(verify_runner_token)])
async def runner_task_heartbeat(
    task_id: str,
    runner_name: str = Query(...),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    now = _utcnow()
    task = (await db.execute(select(Task).where(Task.id == task_id))).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if task.state in ACTIVE_EXEC_STATES:
        task.lease_expires_at = now + timedelta(seconds=30)
    task.last_heartbeat_at = now
    runner = (await db.execute(select(Runner).where(Runner.name == runner_name))).scalar_one_or_none()
    if runner:
        runner.last_heartbeat_at = now
    await db.commit()
    return {"ok": True, "lease_expires_at": task.lease_expires_at.isoformat() if task.lease_expires_at else None}


@router.post("/runner/tasks/{task_id}/file-changes", dependencies=[Depends(verify_runner_token)])
async def runner_ingest_file_changes(
    task_id: str,
    payload: FileChangesIngest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    task = (await db.execute(select(Task).where(Task.id == task_id))).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if payload.base_commit_sha:
        task.base_commit_sha = payload.base_commit_sha
    if payload.working_branch:
        task.working_branch = payload.working_branch
    for item in payload.changes:
        db.add(
            FileChange(
                task_id=task_id,
                file_path=item.file_path,
                change_type=item.change_type,
                diff_text=redact_secrets(item.diff_text[:20000]),
            )
        )
    await record_event(
        db,
        task_id,
        "file_changes_recorded",
        f"Recorded {len(payload.changes)} file change(s) on branch {payload.working_branch or task.working_branch}.",
        capability="coding",
    )
    await db.commit()
    return {"recorded": len(payload.changes)}


@router.post("/runner/tasks/{task_id}/approvals", dependencies=[Depends(verify_runner_token)])
async def runner_request_approval(
    task_id: str,
    payload: RunnerApprovalRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    task = (await db.execute(select(Task).where(Task.id == task_id))).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    approval = Approval(
        task_id=task_id,
        action_type=payload.action_type,
        description=payload.description,
        status=ApprovalStatus.PENDING,
    )
    db.add(approval)
    task.state = TaskState.WAITING_FOR_APPROVAL
    task.lease_expires_at = None
    await record_event(
        db,
        task_id,
        "approval_requested",
        f"Paused for human approval ({payload.action_type}): {payload.description}",
        capability="supervisor",
        payload={"resume_key": payload.resume_key},
    )
    await db.commit()
    await db.refresh(approval)
    return {"approval_id": approval.id, "state": task.state.value}


@router.post("/runner/tasks/{task_id}/events", dependencies=[Depends(verify_runner_token)])
async def runner_ingest_event(
    task_id: str,
    payload: RunnerEventIngest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    task = (await db.execute(select(Task).where(Task.id == task_id))).scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    await record_event(
        db,
        task_id=task_id,
        event_type=payload.event_type,
        message=payload.message,
        capability=payload.capability,
        payload=payload.payload,
    )

    if payload.step_key and payload.step_status:
        if payload.step_status == StepStatus.RUNNING:
            task.current_agent = payload.capability
        step = (
            await db.execute(
                select(WorkflowStep).where(WorkflowStep.task_id == task_id, WorkflowStep.step_key == payload.step_key)
            )
        ).scalar_one_or_none()
        if step:
            step.status = payload.step_status
            if payload.step_status == StepStatus.RUNNING and not step.started_at:
                step.started_at = _utcnow()
            if payload.step_status in (StepStatus.COMPLETED, StepStatus.FAILED, StepStatus.SKIPPED):
                step.ended_at = _utcnow()
            if payload.step_output is not None:
                step.output_json = payload.step_output

    if payload.verification_status:
        task.verification_status = payload.verification_status

    task.last_heartbeat_at = _utcnow()
    if payload.task_state:
        task.state = payload.task_state
        if payload.task_state in (
            TaskState.COMPLETED,
            TaskState.FAILED,
            TaskState.PARTIALLY_COMPLETED,
            TaskState.BLOCKED,
            TaskState.INTERRUPTED,
        ):
            task.completed_at = _utcnow()
            task.result_summary = redact_secrets(payload.message)
            await generate_morning_report(db, task)

    await db.commit()
    return {"ok": True}


@router.post("/runner/tasks/{task_id}/checkpoints", dependencies=[Depends(verify_runner_token)])
async def runner_ingest_checkpoint(
    task_id: str,
    payload: CheckpointIngest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    cp = await save_checkpoint(
        db,
        task_id=task_id,
        workflow_id=payload.workflow_id,
        state=payload.state,
        completed_steps=payload.completed_steps,
        pending_steps=payload.pending_steps,
        active_capability=payload.active_capability,
        git_ref=payload.git_ref,
        verification_status=payload.verification_status,
        retry_info=payload.retry_info,
        artifacts=payload.artifacts,
    )
    await db.commit()
    return {"checkpoint_id": cp.id}


@router.post("/runner/tasks/{task_id}/verification", dependencies=[Depends(verify_runner_token)])
async def runner_ingest_verification(
    task_id: str,
    payload: VerificationIngest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    if payload.test_framework and payload.exit_code is not None:
        db.add(
            TestResult(
                task_id=task_id,
                framework=payload.test_framework,
                command=payload.test_command or "",
                passed=payload.passed,
                failed=payload.failed,
                skipped=payload.skipped,
                exit_code=payload.exit_code,
                raw_output=redact_secrets(payload.raw_output[:20000]),
            )
        )
    if payload.sonar_project_key and payload.sonar_status:
        db.add(
            SonarAnalysis(
                task_id=task_id,
                project_key=payload.sonar_project_key,
                ce_task_id=payload.sonar_ce_task_id,
                status=payload.sonar_status,
                quality_gate_status=payload.quality_gate_status,
                bugs=payload.bugs,
                vulnerabilities=payload.vulnerabilities,
                code_smells=payload.code_smells,
                security_hotspots=payload.security_hotspots,
                findings_json=payload.findings,
            )
        )
    await db.commit()
    return {"ok": True}

