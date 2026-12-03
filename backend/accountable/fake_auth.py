"""A stand-in for Supabase Auth, mounted only with ACCOUNTABLE_TEST=1 (C18).

It answers the requests the frontend makes to Supabase (sign-in, refresh, sign-out
and the signing keys) for a few test users, so the end-to-end tests and ui-check
run the real sign-in code with no real password, no internet and no Supabase.
"""

import secrets
import time
import uuid
from typing import Annotated, Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import APIRouter, Body, Header, Query, Response
from fastapi.responses import JSONResponse
from jwt.algorithms import ECAlgorithm

from accountable.auth import AUDIENCE, StaticKeys, Verifier

# The frontend calls {supabase_url}/auth/v1/..., so /auth-config hands it this.
BASE_PATH = "/api/test/auth"
ISSUER = f"{BASE_PATH}/auth/v1"
KEY_ID = "accountable-test-key"
TOKEN_SECONDS = 3600

# Made when the server starts, so no key is written anywhere.
_private_key = ec.generate_private_key(ec.SECP256R1())
JWKS = {
    "keys": [
        {
            **ECAlgorithm.to_jwk(_private_key.public_key(), as_dict=True),
            "kid": KEY_ID,
            "alg": "ES256",
            "use": "sig",
        }
    ]
}
VERIFIER = Verifier(StaticKeys(JWKS), ISSUER)

# Test-only people. Their passwords exist only here and in the tests.
TEST_USERS: dict[str, dict[str, Any]] = {
    "sam@example.com": {
        "id": str(uuid.UUID("5a3e0000-0000-4000-8000-000000000001")),
        "password": "sam-test-password",
        "user_metadata": {"display_name": "Sam Rivera"},
    },
    "alex@example.com": {
        "id": str(uuid.UUID("a1e40000-0000-4000-8000-000000000002")),
        "password": "alex-test-password",
        "user_metadata": {},
    },
}

# refresh token -> email. In memory: a restart signs everyone out, as it should in tests.
_refresh_tokens: dict[str, str] = {}


def _error(status: int, code: str, message: str) -> JSONResponse:
    """Supabase Auth's error shape."""
    return JSONResponse(
        status_code=status, content={"code": status, "error_code": code, "msg": message}
    )


def access_token(email: str, seconds: int = TOKEN_SECONDS) -> str:
    person = TEST_USERS[email]
    now = int(time.time())
    claims = {
        "sub": person["id"],
        "email": email,
        "user_metadata": person["user_metadata"],
        "aud": AUDIENCE,
        "iss": ISSUER,
        "role": "authenticated",
        "iat": now,
        "exp": now + seconds,
    }
    return jwt.encode(claims, _private_key, algorithm="ES256", headers={"kid": KEY_ID})


def _session(email: str) -> dict[str, Any]:
    refresh_token = secrets.token_urlsafe(24)
    _refresh_tokens[refresh_token] = email
    person = TEST_USERS[email]
    return {
        "access_token": access_token(email),
        "token_type": "bearer",
        "expires_in": TOKEN_SECONDS,
        "expires_at": int(time.time()) + TOKEN_SECONDS,
        "refresh_token": refresh_token,
        "user": {"id": person["id"], "email": email, "user_metadata": person["user_metadata"]},
    }


def _sign_in(body: dict[str, Any]) -> JSONResponse:
    email = str(body.get("email", "")).strip().lower()
    person = TEST_USERS.get(email)
    if person is None or body.get("password") != person["password"]:
        return _error(400, "invalid_credentials", "Invalid login credentials")
    return JSONResponse(_session(email))


def _refresh(body: dict[str, Any]) -> JSONResponse:
    # Each refresh token works once, as Supabase rotates them.
    email = _refresh_tokens.pop(str(body.get("refresh_token", "")), None)
    if email is None:
        return _error(
            400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found"
        )
    return JSONResponse(_session(email))


def router() -> APIRouter:
    routes = APIRouter(prefix="/auth", include_in_schema=False)

    @routes.post("/auth/v1/token")
    def token(
        grant_type: Annotated[str, Query()], body: Annotated[dict[str, Any], Body()]
    ) -> JSONResponse:
        if grant_type == "password":
            return _sign_in(body)
        if grant_type == "refresh_token":
            return _refresh(body)
        return _error(400, "validation_failed", "Unsupported grant type")

    @routes.post("/auth/v1/logout", status_code=204)
    def logout(authorization: Annotated[str | None, Header()] = None) -> Response:
        """Ends every session of the person whose token is sent, as Supabase's global scope does."""
        token = (authorization or "").removeprefix("Bearer ").strip()
        try:
            claims = jwt.decode(
                token, _private_key.public_key(), algorithms=["ES256"], audience=AUDIENCE
            )
        except jwt.PyJWTError:
            return _error(401, "bad_jwt", "Invalid token")
        for refresh_token, email in list(_refresh_tokens.items()):
            if email == claims["email"]:
                del _refresh_tokens[refresh_token]
        return Response(status_code=204)

    @routes.get("/auth/v1/.well-known/jwks.json")
    def jwks() -> dict[str, Any]:
        return JWKS

    return routes
