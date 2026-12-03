"""Users, and who added and last changed each record.

Existing rows are credited to the Sample data user (C16), added and last changed
when they were created.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-03 09:00:00.000000

"""

from collections.abc import Sequence
from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | Sequence[str] | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Copied, not imported: a migration must keep working after the app's code moves on.
SAMPLE_USER_ID = "00000000-0000-0000-0000-000000000000"
CRM_TABLES = ("organizations", "contacts", "deals", "activities")


def upgrade() -> None:
    users = op.create_table(
        "users",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=True),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
        sa.UniqueConstraint("email", name=op.f("uq_users_email")),
    )
    now = datetime.now(UTC).replace(tzinfo=None)
    op.bulk_insert(
        users,
        [
            {
                "id": SAMPLE_USER_ID,
                "email": None,
                "name": "Sample data",
                "created_at": now,
                "updated_at": now,
            }
        ],
    )

    with op.batch_alter_table("activities") as batch_op:
        batch_op.add_column(sa.Column("updated_at", sa.DateTime(), nullable=True))
    for name in CRM_TABLES:
        _add_authors(name)


def _add_authors(name: str) -> None:
    with op.batch_alter_table(name) as batch_op:
        batch_op.add_column(sa.Column("created_by", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("updated_by", sa.String(length=64), nullable=True))

    table = sa.table(
        name,
        sa.column("created_by", sa.String),
        sa.column("updated_by", sa.String),
        sa.column("created_at", sa.DateTime),
        sa.column("updated_at", sa.DateTime),
    )
    values: dict = {"created_by": SAMPLE_USER_ID, "updated_by": SAMPLE_USER_ID}
    if name == "activities":
        values["updated_at"] = table.c.created_at
    op.execute(sa.update(table).values(**values))

    with op.batch_alter_table(name) as batch_op:
        for column in ("created_by", "updated_by"):
            batch_op.alter_column(column, existing_type=sa.String(length=64), nullable=False)
            batch_op.create_foreign_key(
                batch_op.f(f"fk_{name}_{column}_users"),
                "users",
                [column],
                ["id"],
                ondelete="RESTRICT",
            )
        if name == "activities":
            batch_op.alter_column("updated_at", existing_type=sa.DateTime(), nullable=False)


def downgrade() -> None:
    for name in CRM_TABLES:
        with op.batch_alter_table(name) as batch_op:
            batch_op.drop_constraint(batch_op.f(f"fk_{name}_updated_by_users"), type_="foreignkey")
            batch_op.drop_constraint(batch_op.f(f"fk_{name}_created_by_users"), type_="foreignkey")
            batch_op.drop_column("updated_by")
            batch_op.drop_column("created_by")
            if name == "activities":
                batch_op.drop_column("updated_at")
    op.drop_table("users")
