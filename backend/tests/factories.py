"""Small helpers that sign test requests in, and create records through the API."""

import time
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

from accountable.auth import AUDIENCE, StaticKeys
from accountable.users import SAMPLE_USER, added

TODAY = "2026-11-24"

# The API only answers to local host names (TrustedHostMiddleware), so test clients use one.
LOCAL = "http://localhost"

# One key for the whole test run: making keys is slow, and tests must stay under a second.
TEST_ISSUER = "https://tests.invalid/auth/v1"
TEST_KID = "pytest-key"
_key = ec.generate_private_key(ec.SECP256R1())
TEST_JWKS = {
    "keys": [
        {
            **ECAlgorithm.to_jwk(_key.public_key(), as_dict=True),
            "kid": TEST_KID,
            "alg": "ES256",
            "use": "sig",
        }
    ]
}
TEST_KEYS = StaticKeys(TEST_JWKS)

# The person every `client` request comes from, unless a test says otherwise.
SAM: dict[str, Any] = {
    "sub": "11111111-1111-4111-8111-111111111111",
    "email": "sam@example.com",
    "name": "Sam Rivera",
}
ALEX: dict[str, Any] = {
    "sub": "22222222-2222-4222-8222-222222222222",
    "email": "alex@example.com",
    "name": None,
}


def token(
    sub: str = SAM["sub"],
    email: str | None = SAM["email"],
    name: str | None = SAM["name"],
    *,
    expires_in: int = 3600,
    key=None,
    kid: str = TEST_KID,
    **claims,
) -> str:
    """A signed access token shaped like Supabase's. Override any claim with keyword arguments."""
    now = int(time.time())
    body = {
        "sub": sub,
        "email": email,
        "user_metadata": {"display_name": name} if name else {},
        "aud": AUDIENCE,
        "iss": TEST_ISSUER,
        "role": "authenticated",
        "iat": now,
        "exp": now + expires_in,
        **claims,
    }
    return jwt.encode(body, key or _key, algorithm="ES256", headers={"kid": kid})


def bearer(person: dict | None = None) -> dict[str, str]:
    person = person or SAM
    return {"Authorization": f"Bearer {token(person['sub'], person['email'], person['name'])}"}


def signed_in(app: FastAPI, person: dict | None = None) -> TestClient:
    return TestClient(app, base_url=LOCAL, headers=bearer(person))


def ok(response, status: int = 200):
    assert response.status_code == status, response.text
    return response.json() if response.content else None


def org(client: TestClient, name: str = "Atlas Engineering", **kw) -> dict:
    return ok(client.post("/api/organizations", json={"name": name, **kw}), 201)


def contact(client: TestClient, name: str = "Sofia Lindqvist", **kw) -> dict:
    return ok(client.post("/api/contacts", json={"name": name, **kw}), 201)


def deal(
    client: TestClient, name: str = "Multi-site licence", value_cents: int = 1_000_000, **kw
) -> dict:
    return ok(client.post("/api/deals", json={"name": name, "value_cents": value_cents, **kw}), 201)


def activity(client: TestClient, description: str = "Intro call", **kw) -> dict:
    body = {"type": "call", "description": description, "occurred_on": TODAY, **kw}
    return ok(client.post("/api/activities", json=body), 201)


def move(client: TestClient, deal_id: int, stage: str, index: int = 0, today: str = TODAY) -> dict:
    return ok(
        client.post(
            f"/api/deals/{deal_id}/move", json={"stage": stage, "index": index, "today": today}
        )
    )


def column(board: dict, stage: str) -> list[str]:
    return [d["name"] for d in next(c for c in board["columns"] if c["stage"] == stage)["deals"]]


def authored() -> dict:
    """Who-columns for rows a test inserts straight into the database: the Sample data user."""
    return added(SAMPLE_USER)
