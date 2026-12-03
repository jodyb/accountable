"""People's names and their users rows (C15, C16)."""

from datetime import datetime

from sqlalchemy import func, select

from accountable import users
from accountable.users import SAMPLE_USER_ID, name_from, upsert

CLAIMS = {
    "sub": "33333333-3333-4333-8333-333333333333",
    "email": "jody.baty@example.com",
    "user_metadata": {"display_name": "Jody Baty"},
}


def row(conn, user_id=CLAIMS["sub"]):
    return conn.execute(select(users.users).where(users.users.c.id == user_id)).mappings().first()


def test_name_is_display_name_then_the_part_before_the_at():
    assert name_from("jody.baty@example.com", {"display_name": "  Jody Baty "}) == "Jody Baty"
    assert name_from("jody.baty@example.com", {"display_name": "   "}) == "jody.baty"
    assert name_from("alex@example.com", {}) == "alex"
    assert name_from("alex@example.com", None) == "alex"


def test_a_new_person_gets_a_row(engine):
    with engine.begin() as conn:
        user = upsert(conn, CLAIMS)
        stored = row(conn)
    assert (user.id, user.email, user.name) == (CLAIMS["sub"], CLAIMS["email"], "Jody Baty")
    assert (stored["email"], stored["name"]) == ("jody.baty@example.com", "Jody Baty")


def test_a_changed_name_or_email_updates_the_row(engine):
    with engine.begin() as conn:
        upsert(conn, CLAIMS)
        upsert(conn, {**CLAIMS, "user_metadata": {}})
        assert row(conn)["name"] == "jody.baty"
        upsert(conn, {**CLAIMS, "email": "jody@example.org", "user_metadata": {}})
        assert (row(conn)["email"], row(conn)["name"]) == ("jody@example.org", "jody")


def test_the_same_claims_write_nothing(engine):
    with engine.begin() as conn:
        upsert(conn, CLAIMS)
        conn.execute(
            users.users.update()
            .where(users.users.c.id == CLAIMS["sub"])
            .values(updated_at=datetime(2026, 1, 1))
        )
        upsert(conn, CLAIMS)
        assert row(conn)["updated_at"] == datetime(2026, 1, 1)
        assert conn.scalar(select(func.count()).select_from(users.users)) == 2  # with Sample data


def test_the_sample_data_user_exists_with_no_email(engine):
    with engine.connect() as conn:
        sample = row(conn, SAMPLE_USER_ID)
    assert (sample["name"], sample["email"]) == ("Sample data", None)


def test_added_and_changed_stamp_the_person():
    person = users.User(id="u1", email="a@example.com", name="A")
    new = users.added(person)
    assert new["created_by"] == new["updated_by"] == "u1"
    assert new["created_at"] == new["updated_at"]
    assert set(users.changed(person)) == {"updated_by", "updated_at"}
