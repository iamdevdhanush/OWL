"""Add current_agent and last_heartbeat_at to tasks for overnight job telemetry.

Revision ID: 0003_overnight_job_telemetry
Revises: 0002_trust_ledger_immutability
Create Date: 2026-12-21
"""
from alembic import op
import sqlalchemy as sa


revision = "0003_overnight_job_telemetry"
down_revision = "0002_trust_ledger_immutability"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    cols = {c["name"] for c in inspector.get_columns("tasks")}
    if "current_agent" not in cols:
        op.add_column("tasks", sa.Column("current_agent", sa.String(length=60), nullable=False, server_default=""))
    if "last_heartbeat_at" not in cols:
        op.add_column("tasks", sa.Column("last_heartbeat_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("tasks", "last_heartbeat_at")
    op.drop_column("tasks", "current_agent")

