from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field

from app.db.models import ApprovalStatus, PermissionLevel, SonarStatus, StepStatus, TaskState, VerificationStatus


class UserCreate(BaseModel):
    email: str
    name: str
    password: str = Field(min_length=8)


class UserLogin(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict[str, Any]


class RepositoryCreate(BaseModel):
    name: str
    owner_name: str = "local"
    source_type: str = "local"
    local_path: str = ""
    remote_url: str = ""
    default_branch: str = "main"
    permission_level: PermissionLevel = PermissionLevel.READ_ONLY
    is_demo: bool = False


class RepositoryPermissionUpdate(BaseModel):
    permission_level: PermissionLevel


class TaskCreate(BaseModel):
    repository_id: str
    prompt: str = Field(min_length=3)
    branch: str = "main"
    permission_level: PermissionLevel = PermissionLevel.READ_ONLY
    execution_mode: str = "local"
    require_approval_before_modify: bool = True
    max_duration_seconds: int = 21600
    is_demo: bool = False


class TaskActionResponse(BaseModel):
    task_id: str
    state: TaskState
    message: str


class ApprovalDecision(BaseModel):
    decision: ApprovalStatus
    note: str = ""


class ProviderConfigCreate(BaseModel):
    provider_name: str
    model_id: str
    base_url: str = ""
    api_key: str = ""
    is_default: bool = True


class RunnerRegister(BaseModel):
    name: str
    mode: str = "local"
    sandbox_mode: str = "subprocess"
    capabilities: dict[str, Any] = Field(default_factory=dict)
    diagnostics: dict[str, Any] = Field(default_factory=dict)


class RunnerEventIngest(BaseModel):
    event_type: str
    capability: str = "supervisor"
    message: str
    payload: dict[str, Any] = Field(default_factory=dict)
    step_key: str | None = None
    step_status: StepStatus | None = None
    step_output: dict[str, Any] | None = None
    task_state: TaskState | None = None
    verification_status: VerificationStatus | None = None


class CheckpointIngest(BaseModel):
    workflow_id: str
    state: TaskState
    completed_steps: list[str]
    pending_steps: list[str]
    active_capability: str = ""
    git_ref: str = ""
    verification_status: VerificationStatus = VerificationStatus.NOT_RUN
    retry_info: dict[str, Any] = Field(default_factory=dict)
    artifacts: dict[str, Any] = Field(default_factory=dict)


class VerificationIngest(BaseModel):
    test_framework: str | None = None
    test_command: str | None = None
    passed: int = 0
    failed: int = 0
    skipped: int = 0
    exit_code: int | None = None
    raw_output: str = ""
    sonar_project_key: str | None = None
    sonar_ce_task_id: str = ""
    sonar_status: SonarStatus | None = None
    quality_gate_status: str = "NONE"
    bugs: int = 0
    vulnerabilities: int = 0
    code_smells: int = 0
    security_hotspots: int = 0
    findings: list[dict[str, Any]] = Field(default_factory=list)


class FileChangeItem(BaseModel):
    file_path: str
    change_type: str  # modified | added | deleted
    diff_text: str = ""


class FileChangesIngest(BaseModel):
    base_commit_sha: str = ""
    working_branch: str = ""
    changes: list[FileChangeItem] = Field(default_factory=list)


class RunnerApprovalRequest(BaseModel):
    action_type: str
    description: str
    resume_key: str = ""

