"""The top bar's search across organizations, contacts and deals (R45, C19)."""

from typing import Annotated, Any

from fastapi import APIRouter, Query
from sqlalchemy import ColumnElement, Connection, Select, String, case, select
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.sql.functions import FunctionElement

from accountable.crm import schemas
from accountable.crm.tables import contacts, deals, organizations
from accountable.db import Conn

router = APIRouter(prefix="/search", tags=["search"])

MIN_LENGTH = 2
PER_KIND = 5


class fold(FunctionElement):
    """Lower case that knows accented letters, the same way on both databases.

    Named in lower case, like the SQL functions it compiles to.
    """

    type = String()
    inherit_cache = True


@compiles(fold)
def _fold_default(element: fold, compiler: Any, **kw: Any) -> str:
    return f"lower({compiler.process(element.clauses, **kw)})"


@compiles(fold, "sqlite")
def _fold_sqlite(element: fold, compiler: Any, **kw: Any) -> str:
    # SQLite's own lower() only knows A to Z; db.py registers this one on each connection.
    return f"unicode_lower({compiler.process(element.clauses, **kw)})"


def matching(stmt: Select, name: ColumnElement, text: str) -> Select:
    """Names containing the text, those that start with it first, each set by name."""
    folded = fold(name)
    starts_first = case((folded.startswith(text, autoescape=True), 0), else_=1)
    return (
        stmt.where(folded.contains(text, autoescape=True))
        .order_by(starts_first, folded, name)
        .limit(PER_KIND)
    )


def search_all(conn: Connection, q: str) -> dict:
    text = q.strip().lower()
    if len(text) < MIN_LENGTH:
        return {"organizations": [], "contacts": [], "deals": []}
    orgs = select(organizations.c.id, organizations.c.name, organizations.c.industry)
    people = select(
        contacts.c.id,
        contacts.c.name,
        contacts.c.job_title,
        organizations.c.name.label("organization_name"),
    ).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )
    sales = select(
        deals.c.id,
        deals.c.name,
        deals.c.stage,
        deals.c.value_cents,
        organizations.c.name.label("organization_name"),
    ).select_from(deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id))

    def run(stmt: Select, name: ColumnElement):
        return conn.execute(matching(stmt, name, text)).mappings().all()

    return {
        "organizations": run(orgs, organizations.c.name),
        "contacts": run(people, contacts.c.name),
        "deals": run(sales, deals.c.name),
    }


@router.get("", response_model=schemas.SearchResults)
def search(conn: Conn, q: Annotated[str, Query(max_length=200)] = ""):
    return search_all(conn, q)
