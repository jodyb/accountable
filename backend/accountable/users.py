"""People: the users table, their names, and who added or changed a record (C15 to C17)."""

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel
from sqlalchemy import Column, Connection, DateTime, String, Table, insert, select, update

from accountable.db import metadata

# Fixed, and never a Supabase user id, so nobody can sign in as it (C16).
SAMPLE_USER_ID = "00000000-0000-0000-0000-000000000000"
SAMPLE_USER_NAME = "Sample data"


def utcnow() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


users = Table(
    "users",
    metadata,
    Column("id", String(64), primary_key=True),
    Column("email", String(320), unique=True),
    Column("name", String(200), nullable=False),
    Column("created_at", DateTime, nullable=False, default=utcnow),
    Column("updated_at", DateTime, nullable=False, default=utcnow),
)


@dataclass(frozen=True)
class User:
    """The signed-in person, taken from their token (R42)."""

    id: str
    email: str | None
    name: str


class Person(BaseModel):
    """A person as records show them: who added or last changed it."""

    id: str
    name: str


def name_from(email: str | None, metadata: dict[str, Any] | None) -> str:
    """display_name from the user metadata, else the part of the email before the @."""
    display_name = (metadata or {}).get("display_name")
    if isinstance(display_name, str) and display_name.strip():
        return display_name.strip()
    return (email or "").split("@")[0] or "Unknown"


def from_claims(claims: dict[str, Any]) -> User:
    email = claims.get("email") or None
    return User(id=claims["sub"], email=email, name=name_from(email, claims.get("user_metadata")))


def upsert(conn: Connection, claims: dict[str, Any]) -> User:
    """Add the person's row the first time, and keep their email and name up to date."""
    user = from_claims(claims)
    row = conn.execute(select(users).where(users.c.id == user.id)).mappings().first()
    if row is None:
        now = utcnow()
        conn.execute(
            insert(users).values(
                id=user.id, email=user.email, name=user.name, created_at=now, updated_at=now
            )
        )
    elif (row["email"], row["name"]) != (user.email, user.name):
        conn.execute(
            update(users)
            .where(users.c.id == user.id)
            .values(email=user.email, name=user.name, updated_at=utcnow())
        )
    return user


def added(user: User) -> dict[str, Any]:
    """Column values for a new record. Added and changed match until someone edits it."""
    now = utcnow()
    return {"created_by": user.id, "created_at": now, "updated_by": user.id, "updated_at": now}


def changed(user: User) -> dict[str, Any]:
    """Column values for a record someone saved (C17)."""
    return {"updated_by": user.id, "updated_at": utcnow()}


SAMPLE_USER = User(id=SAMPLE_USER_ID, email=None, name=SAMPLE_USER_NAME)
