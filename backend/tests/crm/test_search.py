"""The top bar's search (R45, C19): part of a name, any case, accents, limits and order."""

import pytest
from sqlalchemy import select
from sqlalchemy.dialects import postgresql

from accountable.crm.search import fold, matching
from accountable.crm.tables import organizations
from tests import factories as f


def search(client, q: str) -> dict:
    return f.ok(client.get("/api/search", params={"q": q}))


def names(results: list[dict]) -> list[str]:
    return [r["name"] for r in results]


def test_part_of_a_name_in_any_case_finds_each_kind(client):
    org = f.org(client, "Northwind Logistics", industry="Logistics")
    person = f.contact(client, "Maya Northcott", job_title="COO", organization_id=org["id"])
    f.deal(client, "Northern expansion", organization_id=org["id"], stage="Proposal")
    f.org(client, "Atlas Engineering")

    found = search(client, "NORTH")
    assert found["organizations"] == [
        {"id": org["id"], "name": "Northwind Logistics", "industry": "Logistics"}
    ]
    assert found["contacts"] == [
        {
            "id": person["id"],
            "name": "Maya Northcott",
            "job_title": "COO",
            "organization_name": "Northwind Logistics",
        }
    ]
    [deal] = found["deals"]
    assert deal["name"] == "Northern expansion"
    assert (deal["stage"], deal["value_cents"], deal["organization_name"]) == (
        "Proposal",
        1_000_000,
        "Northwind Logistics",
    )
    assert names(search(client, "wind log")["organizations"]) == ["Northwind Logistics"]


def test_accented_letters_match_in_any_case(client):
    f.org(client, "École Montessori")
    f.org(client, "ÅSA Shipping")
    assert names(search(client, "école")["organizations"]) == ["École Montessori"]
    assert names(search(client, "ÉCOLE")["organizations"]) == ["École Montessori"]
    assert names(search(client, "åsa")["organizations"]) == ["ÅSA Shipping"]


@pytest.mark.parametrize(("q", "expected"), [("50%", ["50% Off Ltd"]), ("a_b", ["a_b labs"])])
def test_percent_and_underscore_match_themselves(client, q, expected):
    for name in ("50% Off Ltd", "500 Club", "a_b labs", "axb labs"):
        f.org(client, name)
    assert names(search(client, q)["organizations"]) == expected


def test_at_most_five_of_each_kind(client):
    for i in range(7):
        f.org(client, f"Harbor {i}")
        f.contact(client, f"Harbor Person {i}")
    found = search(client, "harbor")
    assert len(found["organizations"]) == 5
    assert len(found["contacts"]) == 5


def test_names_that_start_with_the_text_come_first_then_by_name(client):
    for name in ("Blue Harbor", "Harbor Health", "Anchor Harbor", "harbor lights"):
        f.org(client, name)
    assert names(search(client, "harbor")["organizations"]) == [
        "Harbor Health",
        "harbor lights",
        "Anchor Harbor",
        "Blue Harbor",
    ]


@pytest.mark.parametrize("q", ["", "a", " a ", "  "])
def test_under_two_characters_gives_empty_lists(client, q):
    f.org(client, "Atlas")
    assert search(client, q) == {"organizations": [], "contacts": [], "deals": []}


def test_needs_a_token(anon_client):
    assert anon_client.get("/api/search", params={"q": "atlas"}).status_code == 401


def test_postgres_uses_its_own_lower():
    stmt = matching(select(organizations.c.id), organizations.c.name, "éc")
    sql = str(stmt.compile(dialect=postgresql.dialect()))
    assert "lower(organizations.name)" in sql
    assert "unicode_lower" not in sql
    assert str(fold(organizations.c.name).compile(dialect=postgresql.dialect())) == (
        "lower(organizations.name)"
    )
