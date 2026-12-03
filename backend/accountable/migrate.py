"""Apply Alembic migrations from code (on start, in seed and in tests)."""

from collections.abc import Iterable

from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import Connection, Engine, text

from accountable import config


def alembic_config(engine: Engine) -> Config:
    cfg = Config(str(config.ALEMBIC_INI))
    cfg.set_main_option("script_location", str(config.BACKEND_DIR / "migrations"))
    cfg.attributes["engine"] = engine
    return cfg


def current_revision(engine: Engine) -> str | None:
    with engine.connect() as conn:
        return MigrationContext.configure(conn).get_current_revision()


def upgrade(engine: Engine, revision: str = "head") -> bool:
    """Apply pending migrations. True when the database had none before: it was just created."""
    created = current_revision(engine) is None
    command.upgrade(alembic_config(engine), revision)
    return created


def downgrade(engine: Engine, revision: str) -> None:
    command.downgrade(alembic_config(engine), revision)


def enable_row_level_security(conn: Connection, table_names: Iterable[str]) -> None:
    """Row level security with no policies, so Supabase's Data API can't reach the tables.

    SQLAlchemy has no construct for this Postgres statement, hence the text. The
    names come from the metadata, and are quoted anyway.
    """
    quote = conn.dialect.identifier_preparer.quote
    for name in table_names:
        conn.execute(text(f"ALTER TABLE {quote(name)} ENABLE ROW LEVEL SECURITY"))
