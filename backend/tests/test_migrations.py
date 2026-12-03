"""Migrations build the schema in the metadata, run both ways, and run on start."""

from datetime import datetime
from typing import cast

import sqlalchemy as sa
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Connection, create_mock_engine, inspect, select
from sqlalchemy.dialects import postgresql

from accountable import db, migrate
from accountable.crm.tables import activities, contacts, organizations
from accountable.main import create_app
from accountable.users import SAMPLE_USER_ID, users
from tests.factories import signed_in

CRM_TABLES = {"organizations", "contacts", "deals", "activities"}
ALL_TABLES = CRM_TABLES | {"users"}


def revisions(engine) -> list[str]:
    script = ScriptDirectory.from_config(migrate.alembic_config(engine))
    return [r.revision for r in reversed(list(script.walk_revisions()))]


def _current(engine) -> set[str]:
    with engine.connect() as conn:
        return set(MigrationContext.configure(conn).get_current_heads())


def test_upgrade_builds_tables_constraints_and_indexes(tmp_path):
    engine = db.make_engine(tmp_path / "m.db")
    migrate.upgrade(engine)
    insp = inspect(engine)
    assert ALL_TABLES <= set(insp.get_table_names())

    checks = {t: {c["name"] for c in insp.get_check_constraints(t)} for t in CRM_TABLES}
    assert checks["contacts"] == {"ck_contacts_status"}
    assert checks["deals"] == {"ck_deals_stage", "ck_deals_value_cents", "ck_deals_probability"}
    assert checks["activities"] == {"ck_activities_type", "ck_activities_contact_or_deal"}

    deal_indexes = {i["name"] for i in insp.get_indexes("deals")}
    assert {
        "ix_deals_stage_position",
        "ix_deals_contact_id",
        "ix_deals_organization_id",
    } <= deal_indexes
    fks = {
        (tuple(fk["constrained_columns"]), fk["referred_table"], fk["options"].get("ondelete"))
        for fk in insp.get_foreign_keys("activities")
    }
    assert fks == {
        (("contact_id",), "contacts", "CASCADE"),
        (("deal_id",), "deals", "CASCADE"),
        (("created_by",), "users", "RESTRICT"),
        (("updated_by",), "users", "RESTRICT"),
    }


def test_autogenerate_finds_no_difference(tmp_path):
    engine = db.make_engine(tmp_path / "m.db")
    migrate.upgrade(engine)
    with engine.connect() as conn:
        diff = compare_metadata(
            MigrationContext.configure(conn, opts={"compare_type": True}), db.metadata
        )
    assert diff == []


def test_every_migration_downgrades_and_upgrades_again(tmp_path):
    engine = db.make_engine(tmp_path / "m.db")
    migrate.upgrade(engine)
    for rev in reversed(revisions(engine)):
        migrate.downgrade(engine, "-1")
        assert rev not in _current(engine)
    assert not ALL_TABLES & set(inspect(engine).get_table_names())
    migrate.upgrade(engine)
    assert ALL_TABLES <= set(inspect(engine).get_table_names())


def test_upgrade_reports_created_only_for_a_new_database(tmp_path):
    engine = db.make_engine(tmp_path / "m.db")
    assert migrate.upgrade(engine) is True
    assert migrate.upgrade(engine) is False
    migrate.downgrade(engine, "0001")
    assert migrate.upgrade(engine) is False


def _old_table(name: str, *columns: str) -> sa.TableClause:
    """A table as migration 0001 made it, with types so SQLite stores dates the same way."""
    types = {"created_at": sa.DateTime, "updated_at": sa.DateTime, "occurred_on": sa.Date}
    return sa.table(name, *(sa.column(c, types.get(c, sa.String)) for c in columns))


def _fill_at_0001(engine) -> None:
    """Rows as they were before sign-in: no who-columns, and no updated_at on activities."""
    at = datetime(2026, 5, 1, 9)
    orgs = _old_table("organizations", "id", "name", "created_at", "updated_at")
    people = _old_table("contacts", "id", "name", "organization_id", "created_at", "updated_at")
    acts = _old_table(
        "activities", "type", "contact_id", "description", "occurred_on", "created_at"
    )
    with engine.begin() as conn:
        conn.execute(sa.insert(orgs).values(id=1, name="Kept Ltd", created_at=at, updated_at=at))
        conn.execute(
            sa.insert(people).values(
                id=1, name="Maya", organization_id=1, created_at=at, updated_at=at
            )
        )
        conn.execute(
            sa.insert(acts).values(
                type="call", contact_id=1, description="Intro", occurred_on=at.date(), created_at=at
            )
        )


def test_0002_credits_existing_rows_to_sample_data(tmp_path):
    engine = db.make_engine(tmp_path / "m.db")
    migrate.upgrade(engine, "0001")
    _fill_at_0001(engine)
    migrate.upgrade(engine)

    with engine.connect() as conn:
        assert (
            conn.scalar(select(users.c.name).where(users.c.id == SAMPLE_USER_ID)) == "Sample data"
        )
        for table in (organizations, contacts, activities):
            row = conn.execute(select(table)).mappings().one()
            assert (row["created_by"], row["updated_by"]) == (SAMPLE_USER_ID, SAMPLE_USER_ID)
            assert row["updated_at"] == row["created_at"]
        # Rebuilding the tables kept the links between them.
        assert conn.scalar(select(contacts.c.organization_id)) == 1
        assert conn.scalar(select(activities.c.contact_id)) == 1
    columns = {c["name"]: c for c in inspect(engine).get_columns("deals")}
    assert not columns["created_by"]["nullable"] and not columns["updated_by"]["nullable"]


def test_start_upgrades_an_out_of_date_database_and_keeps_its_data(db_file):
    engine = db.make_engine(db_file)
    revs = revisions(engine)
    migrate.downgrade(engine, revs[-2])
    _fill_at_0001(engine)
    engine.dispose()

    with signed_in(create_app()) as client:  # runs the start-up migration
        names = [o["name"] for o in client.get("/api/organizations").json()]
    with signed_in(create_app()) as client:  # a second start leaves data alone
        assert [o["name"] for o in client.get("/api/organizations").json()] == names
    assert names == ["Kept Ltd"]
    assert _current(db.make_engine(db_file)) == {revs[-1]}


def test_start_seeds_an_empty_file_because_it_had_no_tables(tmp_path, monkeypatch):
    path = tmp_path / "empty.db"
    path.touch()
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    with signed_in(create_app()) as client:
        assert len(client.get("/api/organizations").json()) > 0
    assert ALL_TABLES <= set(inspect(db.make_engine(path)).get_table_names())


def test_start_never_reseeds_an_emptied_database(db_file):
    """Migrated already, so not new, even with every row gone."""
    with signed_in(create_app()) as client:
        assert client.get("/api/organizations").json() == []


def test_row_level_security_is_switched_on_for_every_table():
    """On a connection that records the SQL it would send to Postgres, so no database is needed."""
    statements: list[str] = []

    def record(sql, *_args, **_kwargs) -> None:
        statements.append(str(sql.compile(dialect=postgresql.dialect())))

    recorder = cast(Connection, create_mock_engine("postgresql+psycopg://", record))
    tables = [*db.metadata.tables, "alembic_version"]
    migrate.enable_row_level_security(recorder, tables)
    assert ALL_TABLES <= set(tables)
    assert statements == [f"ALTER TABLE {name} ENABLE ROW LEVEL SECURITY" for name in tables]
