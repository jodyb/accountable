"""The stand-in for Supabase Auth that test mode mounts (C18)."""

import pytest
from fastapi.testclient import TestClient

from accountable import auth, fake_auth
from accountable.main import create_app
from tests.factories import LOCAL

BASE = "/api/test/auth/auth/v1"
SAM = {"email": "sam@example.com", "password": fake_auth.TEST_USERS["sam@example.com"]["password"]}
ALEX = {
    "email": "alex@example.com",
    "password": fake_auth.TEST_USERS["alex@example.com"]["password"],
}


@pytest.fixture
def test_mode_client(engine, monkeypatch) -> TestClient:
    monkeypatch.setenv("ACCOUNTABLE_TEST", "1")
    # Check tokens the way test mode does, not with the unit tests' own key.
    monkeypatch.setattr(auth, "_override", None)
    return TestClient(create_app(), base_url=LOCAL)


def sign_in(client: TestClient, body: dict) -> dict:
    response = client.post(f"{BASE}/token?grant_type=password", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def test_absent_without_test_mode(anon_client):
    assert anon_client.post(f"{BASE}/token?grant_type=password", json=SAM).status_code == 404
    assert anon_client.get(f"{BASE}/.well-known/jwks.json").status_code == 404


def test_auth_config_points_at_the_stand_in(test_mode_client):
    config = test_mode_client.get("/api/auth-config").json()
    assert config["supabase_url"] == "/api/test/auth"
    assert config["publishable_key"]


@pytest.mark.parametrize(("body", "name"), [(SAM, "Sam Rivera"), (ALEX, "alex")])
def test_password_sign_in_gives_a_session_the_api_accepts(test_mode_client, body, name):
    session = sign_in(test_mode_client, body)
    assert session["token_type"] == "bearer"
    assert session["expires_in"] > 0 and session["refresh_token"]
    assert session["user"]["email"] == body["email"]
    me = test_mode_client.get(
        "/api/me", headers={"Authorization": f"Bearer {session['access_token']}"}
    )
    assert me.json()["name"] == name


def test_a_wrong_password_gets_supabases_error(test_mode_client):
    response = test_mode_client.post(
        f"{BASE}/token?grant_type=password", json={**SAM, "password": "wrong"}
    )
    assert response.status_code == 400
    assert response.json()["error_code"] == "invalid_credentials"
    unknown = {"email": "nobody@example.com", "password": "x"}
    assert (
        test_mode_client.post(f"{BASE}/token?grant_type=password", json=unknown).status_code == 400
    )


def test_refresh_rotates_the_token_and_the_old_one_stops_working(test_mode_client):
    first = sign_in(test_mode_client, SAM)
    refresh = f"{BASE}/token?grant_type=refresh_token"
    second = test_mode_client.post(refresh, json={"refresh_token": first["refresh_token"]})
    assert second.status_code == 200
    assert second.json()["refresh_token"] != first["refresh_token"]
    again = test_mode_client.post(refresh, json={"refresh_token": first["refresh_token"]})
    assert again.status_code == 400


def test_logout_ends_the_session(test_mode_client):
    session = sign_in(test_mode_client, SAM)
    out = test_mode_client.post(
        f"{BASE}/logout", headers={"Authorization": f"Bearer {session['access_token']}"}
    )
    assert out.status_code == 204
    refresh = test_mode_client.post(
        f"{BASE}/token?grant_type=refresh_token", json={"refresh_token": session["refresh_token"]}
    )
    assert refresh.status_code == 400
    assert test_mode_client.post(f"{BASE}/logout").status_code == 401


def test_its_published_keys_verify_its_tokens(test_mode_client):
    jwks = test_mode_client.get(f"{BASE}/.well-known/jwks.json").json()
    token = sign_in(test_mode_client, SAM)["access_token"]
    claims = auth.verify(token, auth.Verifier(auth.StaticKeys(jwks), fake_auth.ISSUER))
    assert claims["email"] == "sam@example.com"
    assert "d" not in jwks["keys"][0]  # the public half only
