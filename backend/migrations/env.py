"""Alembic environment. Reads the shared metadata and the database settings."""

from logging.config import fileConfig

from alembic import context

# Imported for their tables, which register themselves on the shared metadata.
import accountable.crm.tables
import accountable.users  # noqa: F401
from accountable.db import make_engine, metadata
from accountable.migrate import enable_row_level_security

cfg = context.config
if cfg.config_file_name and not cfg.attributes.get("engine"):
    fileConfig(cfg.config_file_name, disable_existing_loggers=False)


def run() -> None:
    engine = cfg.attributes.get("engine") or make_engine()
    is_sqlite = engine.dialect.name == "sqlite"
    with engine.connect() as conn:
        if is_sqlite:
            # Batch mode rebuilds a table by dropping it; with foreign keys on, that
            # drop would null or delete the rows that point at it.
            _foreign_keys(conn, "OFF")
        try:
            with conn.begin():
                context.configure(
                    connection=conn,
                    target_metadata=metadata,
                    render_as_batch=True,  # SQLite needs batch mode to alter columns
                    compare_type=True,
                )
                context.run_migrations()
                if engine.dialect.name == "postgresql":
                    enable_row_level_security(conn, [*metadata.tables, "alembic_version"])
        finally:
            if is_sqlite:
                _foreign_keys(conn, "ON")


def _foreign_keys(conn, state: str) -> None:
    """SQLite ignores this pragma inside a transaction, so it's committed on its own."""
    conn.exec_driver_sql(f"PRAGMA foreign_keys={state}")
    conn.commit()


if context.is_offline_mode():
    raise SystemExit("Offline migrations are not supported.")
run()
