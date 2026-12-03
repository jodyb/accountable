"""Selects that return records with their linked names, used by several CRM modules.

Every record comes with the names of who added it and who last changed it.
"""

from sqlalchemy import FromClause, Join, Select, Table, select

from accountable.crm.tables import activities, contacts, deals, organizations
from accountable.users import users

adder = users.alias("adder")
changer = users.alias("changer")


def _with_authors(table: Table, from_: FromClause) -> Join:
    return from_.join(adder, table.c.created_by == adder.c.id).join(
        changer, table.c.updated_by == changer.c.id
    )


def _author_names() -> tuple:
    return adder.c.name.label("created_by_name"), changer.c.name.label("updated_by_name")


def organization_query() -> Select:
    return select(organizations, *_author_names()).select_from(
        _with_authors(organizations, organizations)
    )


def contact_query() -> Select:
    return select(
        contacts, organizations.c.name.label("organization_name"), *_author_names()
    ).select_from(
        _with_authors(
            contacts,
            contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id),
        )
    )


def deal_query() -> Select:
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
        *_author_names(),
    ).select_from(
        _with_authors(
            deals,
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                contacts, deals.c.contact_id == contacts.c.id
            ),
        )
    )


def activity_query() -> Select:
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
        *_author_names(),
    ).select_from(
        _with_authors(
            activities,
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            ),
        )
    )


def newest_first(stmt: Select) -> Select:
    return stmt.order_by(
        activities.c.occurred_on.desc(), activities.c.created_at.desc(), activities.c.id.desc()
    )
