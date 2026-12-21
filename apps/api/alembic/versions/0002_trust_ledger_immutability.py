"""trust ledger immutability triggers

Revision ID: 0002_trust_ledger_immutability
Revises: 0001_initial
Create Date: 2026-12-18
"""
from alembic import op

revision = "0002_trust_ledger_immutability"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "sqlite":
        op.execute(
            "CREATE TRIGGER IF NOT EXISTS trg_task_events_no_update "
            "BEFORE UPDATE ON task_events "
            "BEGIN SELECT RAISE(ABORT, 'Trust Ledger task_events is append-only'); END;"
        )
        op.execute(
            "CREATE TRIGGER IF NOT EXISTS trg_task_events_no_delete "
            "BEFORE DELETE ON task_events "
            "BEGIN SELECT RAISE(ABORT, 'Trust Ledger task_events is append-only'); END;"
        )
    elif bind.dialect.name == "postgresql":
        op.execute(
            "CREATE OR REPLACE FUNCTION owl_prevent_task_event_mutation() "
            "RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'Trust Ledger task_events is append-only'; END; $$ LANGUAGE plpgsql;"
        )
        op.execute(
            "DO $$ BEGIN "
            "IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_task_events_immutable') THEN "
            "CREATE TRIGGER trg_task_events_immutable BEFORE UPDATE OR DELETE ON task_events "
            "FOR EACH ROW EXECUTE FUNCTION owl_prevent_task_event_mutation(); "
            "END IF; END $$;"
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "sqlite":
        op.execute("DROP TRIGGER IF EXISTS trg_task_events_no_update;")
        op.execute("DROP TRIGGER IF EXISTS trg_task_events_no_delete;")
    elif bind.dialect.name == "postgresql":
        op.execute("DROP TRIGGER IF EXISTS trg_task_events_immutable ON task_events;")
        op.execute("DROP FUNCTION IF EXISTS owl_prevent_task_event_mutation();")

