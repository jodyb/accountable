"""Who added and last changed each record, and the changes that don't count (C17)."""

import time

import pytest

from accountable.main import create_app
from tests import factories as f

SAM = {"id": f.SAM["sub"], "name": "Sam Rivera"}
ALEX = {"id": f.ALEX["sub"], "name": "alex"}


@pytest.fixture
def alex(client):
    """A second person on the same database."""
    return f.signed_in(create_app(), f.ALEX)


def make(client, kind: str) -> tuple[dict, str, dict]:
    """A record of the kind, its URL, and an edit for it."""
    if kind == "organization":
        return f.org(client), "/api/organizations", {"industry": "Energy"}
    if kind == "contact":
        return f.contact(client), "/api/contacts", {"job_title": "CTO"}
    if kind == "deal":
        return f.deal(client), "/api/deals", {"value_cents": 5}
    target = f.contact(client)
    return f.activity(client, contact_id=target["id"]), "/api/activities", {"description": "Later"}


KINDS = ["organization", "contact", "deal", "activity"]


@pytest.mark.parametrize("kind", KINDS)
def test_create_sets_both_to_the_creator(client, kind):
    record, _, _ = make(client, kind)
    assert record["created_by"] == record["updated_by"] == SAM
    assert record["created_at"] == record["updated_at"]


@pytest.mark.parametrize("kind", KINDS)
def test_an_edit_by_someone_else_changes_only_last_changed(client, alex, kind):
    record, url, edit = make(client, kind)
    time.sleep(0.002)
    edited = f.ok(alex.patch(f"{url}/{record['id']}", json=edit))
    assert edited["created_by"] == SAM
    assert edited["created_at"] == record["created_at"]
    assert edited["updated_by"] == ALEX
    assert edited["updated_at"] > record["updated_at"]


@pytest.mark.parametrize("kind", KINDS)
def test_an_empty_edit_changes_nothing(client, alex, kind):
    record, url, _ = make(client, kind)
    assert f.ok(alex.patch(f"{url}/{record['id']}", json={}))["updated_by"] == SAM


def _deal(client, deal_id: int) -> dict:
    return f.ok(client.get(f"/api/deals/{deal_id}"))


def test_a_move_stamps_the_moved_deal_and_not_its_neighbours(client, alex):
    a, b, c = (f.deal(client, name) for name in ("A", "B", "C"))
    f.move(alex, a["id"], "New", 2)  # within its column: still a change to A
    assert _deal(client, a["id"])["updated_by"] == ALEX
    assert {_deal(client, d["id"])["updated_by"]["id"] for d in (b, c)} == {SAM["id"]}
    f.move(alex, b["id"], "Qualified", 0)  # across columns: C's position shifts
    assert _deal(client, b["id"])["updated_by"] == ALEX
    assert _deal(client, c["id"])["updated_by"] == SAM


def test_a_stage_change_entry_is_added_by_the_mover(client, alex):
    deal = f.deal(client)
    f.move(alex, deal["id"], "Proposal")
    entry = f.ok(client.get(f"/api/deals/{deal['id']}/timeline"))[0]
    assert entry["type"] == "stage_change"
    assert entry["created_by"] == ALEX
    by_patch = f.ok(alex.patch(f"/api/deals/{deal['id']}", json={"stage": "Won"}))
    assert by_patch["updated_by"] == ALEX


def test_clearing_a_link_by_deleting_its_target_is_not_a_change(client, alex):
    org = f.org(client)
    person = f.contact(client, organization_id=org["id"])
    deal = f.deal(client, organization_id=org["id"])
    f.ok(alex.delete(f"/api/organizations/{org['id']}"), 204)
    after = f.ok(client.get(f"/api/contacts/{person['id']}"))
    assert after["organization_id"] is None
    assert (after["updated_by"], after["updated_at"]) == (SAM, person["updated_at"])
    assert _deal(client, deal["id"])["updated_at"] == deal["updated_at"]


def test_names_come_back_on_records_timelines_and_recent_activity(client, alex):
    org = f.org(client)
    person = f.contact(alex, organization_id=org["id"])
    deal = f.deal(client, contact_id=person["id"], organization_id=org["id"])
    f.activity(alex, deal_id=deal["id"])

    detail = f.ok(client.get(f"/api/organizations/{org['id']}"))
    assert detail["created_by"] == SAM
    assert detail["contacts"][0]["created_by"] == ALEX
    assert detail["deals"][0]["created_by"] == SAM
    listed = f.ok(client.get("/api/organizations"))[0]
    assert listed["created_by"] == SAM
    assert f.ok(client.get(f"/api/deals/{deal['id']}"))["contact"]["created_by"] == ALEX
    assert f.ok(client.get(f"/api/deals/{deal['id']}/timeline"))[0]["created_by"] == ALEX
    assert f.ok(client.get(f"/api/contacts/{person['id']}/timeline"))[0]["created_by"] == ALEX
    recent = f.ok(client.get(f"/api/dashboard?today={f.TODAY}"))["recent_activity"]
    assert recent[0]["created_by"] == ALEX
    board = f.ok(client.get("/api/pipeline"))
    assert board["columns"][0]["deals"][0]["created_by"] == SAM
