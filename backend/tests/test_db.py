"""The engine for each database, foreign keys, check constraints and search's lower()."""

from datetime import date

import pytest
from sqlalchemy import event, func, insert, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.pool import QueuePool

from accountable import db
from accountable.crm.tables import activities, contacts, deals, organizations
from tests.factories import authored

SUPABASE_URL = "postgresql://postgres.abc@aws-0-eu-west-2.pooler.supabase.com:5432/postgres"


def test_postgres_engine_uses_psycopg_and_a_small_pool():
    engine = db.make_postgres_engine(SUPABASE_URL)  # builds without connecting
    assert isinstance(engine.pool, QueuePool)
    assert engine.url.drivername == "postgresql+psycopg"
    assert engine.url.host == "aws-0-eu-west-2.pooler.supabase.com"
    assert engine.pool.size() == 3
    assert engine.pool._max_overflow == 2
    assert engine.pool._pre_ping is True
    assert not event.contains(engine, "connect", db._prepare_sqlite)


def test_make_engine_picks_postgres_only_when_database_url_is_set(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_URL", SUPABASE_URL)
    assert db.make_engine().dialect.name == "postgresql"
    assert db.make_engine(tmp_path / "named.db").dialect.name == "sqlite"
    monkeypatch.setenv("DATABASE_URL", "")
    assert db.make_engine().dialect.name == "sqlite"


def test_postgres_url_keeps_other_drivers():
    assert db.postgres_url("postgres://u@h/d") == "postgresql+psycopg://u@h/d"
    assert db.postgres_url("postgresql+psycopg://u@h/d") == "postgresql+psycopg://u@h/d"


def test_foreign_keys_are_on_for_every_sqlite_connection(engine):
    for _ in range(3):
        with engine.connect() as conn:
            assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_unicode_lower_folds_accented_letters_on_sqlite(engine):
    with engine.connect() as conn:
        assert conn.scalar(select(func.unicode_lower("École ÅSA"))) == "école åsa"
        # Why it's needed: SQLite's own lower() only knows A to Z.
        assert conn.scalar(select(func.lower("ÉCOLE"))) == "École"


def test_foreign_key_to_missing_row_is_rejected(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(contacts).values(name="Ghost", organization_id=999, **authored()))


def test_author_must_be_a_known_user(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Org", **{**authored(), "created_by": "x"}))


DEAL = {"name": "Deal", "stage": "New", "value_cents": 100, "probability": 10}


@pytest.mark.parametrize(
    "table,values",
    [
        (deals, {**DEAL, "value_cents": -1}),
        (deals, {**DEAL, "probability": -1}),
        (deals, {**DEAL, "probability": 101}),
        (deals, {**DEAL, "stage": "Pending"}),
        (contacts, {"name": "X", "status": "prospect"}),
        (
            activities,
            {
                "type": "meeting",
                "description": "x",
                "occurred_on": date(2026, 1, 1),
                "deal_id": None,
            },
        ),
        (activities, {"type": "note", "description": "x", "occurred_on": date(2026, 1, 1)}),
    ],
    ids=[
        "negative value",
        "probability below 0",
        "probability above 100",
        "unknown stage",
        "unknown status",
        "unknown activity type",
        "activity with no contact or deal",
    ],
)
def test_check_constraints_reject_bad_values(engine, table, values):
    if table is activities and values["type"] == "meeting":
        with engine.begin() as conn:
            new = insert(contacts).values(name="C", **authored())
            values = {**values, "contact_id": db.insert_id(conn, new)}
    with pytest.raises(IntegrityError, match="CHECK"), engine.begin() as conn:
        conn.execute(insert(table).values(**values, **authored()))


def test_money_is_stored_as_integer_cents(engine):
    with engine.begin() as conn:
        conn.execute(insert(deals).values(**{**DEAL, "value_cents": 4_850_000}, **authored()))
        stored = conn.execute(text("SELECT typeof(value_cents), value_cents FROM deals")).one()
    assert tuple(stored) == ("integer", 4_850_000)


def test_status_defaults_to_lead(engine):
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Org", **authored()))
        conn.execute(insert(contacts).values(name="Person", **authored()))
        assert conn.scalar(select(contacts.c.status)) == "lead"
