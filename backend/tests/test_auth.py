"""Every request is checked (R41), and the person comes from the token alone (R42)."""

import re

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.routing import iter_route_contexts
from jwt.algorithms import ECAlgorithm

from accountable import auth
from accountable.main import create_app
from tests import factories as f

OPEN_PATHS = {"/api/health", "/api/auth-config"}


def assert_refused(response) -> None:
    assert response.status_code == 401, response.text
    assert response.json() == {"detail": "Sign in to continue."}
    assert response.headers["www-authenticate"] == "Bearer"


def me(anon_client, token: str):
    return anon_client.get("/api/me", headers={"Authorization": f"Bearer {token}"})


def test_a_valid_token_gives_the_person(anon_client):
    response = me(anon_client, f.token())
    assert response.status_code == 200
    assert response.json() == {"id": f.SAM["sub"], "email": "sam@example.com", "name": "Sam Rivera"}


def test_a_person_with_no_display_name_is_named_from_their_email(anon_client):
    alex = f.token(f.ALEX["sub"], "alex@example.com", None)
    assert me(anon_client, alex).json()["name"] == "alex"


def test_no_token_is_refused(anon_client):
    assert_refused(anon_client.get("/api/me"))
    assert_refused(anon_client.get("/api/me", headers={"Authorization": "Basic abc"}))


@pytest.mark.parametrize(
    "token",
    [
        pytest.param(lambda: "not-a-token", id="malformed"),
        pytest.param(lambda: f.token(expires_in=-10), id="expired"),
        pytest.param(
            lambda: f.token(key=ec.generate_private_key(ec.SECP256R1())), id="wrongly signed"
        ),
        pytest.param(lambda: f.token(aud="anon"), id="wrong audience"),
        pytest.param(lambda: f.token(iss="https://other.supabase.co/auth/v1"), id="wrong issuer"),
        pytest.param(lambda: f.token(kid="unknown"), id="unknown key"),
        pytest.param(
            lambda: jwt.encode({"sub": "x", "aud": "authenticated"}, "s" * 32, algorithm="HS256"),
            id="shared secret",
        ),
    ],
)
def test_bad_tokens_are_refused(anon_client, token):
    assert_refused(me(anon_client, token()))


def test_without_supabase_settings_every_token_is_refused(anon_client, monkeypatch):
    monkeypatch.setattr(auth, "_override", None)
    assert_refused(me(anon_client, f.token()))


@pytest.fixture
def supabase_keys(monkeypatch):
    """The real key source for a Supabase project, with its fetch counted instead of sent."""
    monkeypatch.setattr(auth, "_override", None)
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.invalid")
    auth._supabase_verifier.cache_clear()
    verifier = auth.verifier()
    assert verifier is not None
    assert verifier.issuer == "https://project.supabase.invalid/auth/v1"
    fetches: list[int] = []
    other_key = ECAlgorithm.to_jwk(
        ec.generate_private_key(ec.SECP256R1()).public_key(), as_dict=True
    )
    key_sets = [{"keys": [{**other_key, "kid": "old", "use": "sig"}]}, f.TEST_JWKS]

    def fetch_data():
        fetches.append(1)
        return key_sets[min(len(fetches), len(key_sets)) - 1]

    monkeypatch.setattr(verifier.keys, "fetch_data", fetch_data)
    # The client waits between refreshes so random key ids can't make it fetch on every request.
    monkeypatch.setattr(verifier.keys, "cooldown_duration", 0)
    yield fetches
    auth._supabase_verifier.cache_clear()


def test_an_unknown_key_id_fetches_the_keys_again_once(anon_client, supabase_keys):
    sam = f.token(iss="https://project.supabase.invalid/auth/v1")
    assert me(anon_client, sam).status_code == 200  # first fetch lacked the key; second had it
    assert len(supabase_keys) == 2
    assert me(anon_client, sam).status_code == 200  # cached
    assert len(supabase_keys) == 2
    assert_refused(me(anon_client, f.token(kid="rotated-away")))
    assert len(supabase_keys) == 3


def _example_path(path: str) -> str:
    return re.sub(r"\{[^}]+\}", "1", path)


def test_every_api_route_but_health_and_auth_config_needs_a_token(anon_client):
    """Walks the app's routes, so a route added later is covered without changing this test."""
    checked = 0
    for route in iter_route_contexts(create_app().routes):
        path = route.path or ""
        if not path.startswith("/api") or path in OPEN_PATHS or path.startswith("/api/test"):
            continue
        for method in route.methods or ():
            assert_refused(anon_client.request(method, _example_path(path)))
            checked += 1
    assert checked >= 25


def test_health_and_auth_config_are_open(anon_client):
    assert anon_client.get("/api/health").status_code == 200
    assert anon_client.get("/api/auth-config").status_code == 200


def test_records_are_added_by_the_person_in_the_token(client):
    org = f.org(client)
    assert org["created_by"] == {"id": f.SAM["sub"], "name": "Sam Rivera"}


def test_a_request_cannot_say_who_added_a_record(client):
    response = client.post(
        "/api/organizations", json={"name": "Spoof", "created_by": f.ALEX["sub"]}
    )
    assert response.status_code == 422
    assert client.get("/api/organizations").json() == []
