from collections.abc import AsyncGenerator

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.db.models import Base

settings = get_settings()

engine = create_async_engine(
    settings.owl_database_url,
    echo=False,
    future=True,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        dialect = conn.dialect.name
        if dialect == "sqlite":
            await conn.execute(
                text(
                    "CREATE TRIGGER IF NOT EXISTS trg_task_events_no_update "
                    "BEFORE UPDATE ON task_events "
                    "BEGIN SELECT RAISE(ABORT, 'Trust Ledger task_events is append-only'); END;"
                )
            )
            await conn.execute(
                text(
                    "CREATE TRIGGER IF NOT EXISTS trg_task_events_no_delete "
                    "BEFORE DELETE ON task_events "
                    "BEGIN SELECT RAISE(ABORT, 'Trust Ledger task_events is append-only'); END;"
                )
            )
        elif dialect == "postgresql":
            await conn.execute(
                text(
                    "CREATE OR REPLACE FUNCTION owl_prevent_task_event_mutation() "
                    "RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'Trust Ledger task_events is append-only'; END; $$ LANGUAGE plpgsql;"
                )
            )
            await conn.execute(
                text(
                    "DO $$ BEGIN "
                    "IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_task_events_immutable') THEN "
                    "CREATE TRIGGER trg_task_events_immutable BEFORE UPDATE OR DELETE ON task_events "
                    "FOR EACH ROW EXECUTE FUNCTION owl_prevent_task_event_mutation(); "
                    "END IF; END $$;"
                )
            )


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session

