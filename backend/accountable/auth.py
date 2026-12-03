"""Checks Supabase access tokens, and gives each request the person who sent it (R41, R42).

Tokens are checked here against the project's published signing keys, so no
request waits on Supabase once the keys are cached.
"""

from dataclasses import dataclass
from functools import cache
from typing import Annotated, Any, Protocol

import jwt
from fastapi import APIRouter, Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError

from accountable import config, db, users
from accountable.errors import not_signed_in

ALGORITHMS = ["ES256", "RS256"]
AUDIENCE = "authenticated"
JWKS_PATH = "/auth/v1/.well-known/jwks.json"


class KeySource(Protocol):
    """Finds the public key that signed a token. PyJWKClient is one."""

    def get_signing_key_from_jwt(self, token: str) -> jwt.PyJWK: ...


@dataclass(frozen=True)
class Verifier:
    keys: KeySource
    issuer: str


class StaticKeys:
    """A fixed key set, for the stand-in sign-in and the tests."""

    def __init__(self, jwks: dict[str, Any]):
        self._keys = {key.key_id: key for key in jwt.PyJWKSet.from_dict(jwks).keys}

    def get_signing_key_from_jwt(self, token: str) -> jwt.PyJWK:
        kid = jwt.get_unverified_header(token).get("kid")
        if kid not in self._keys:
            raise jwt.PyJWKClientError(f"No signing key with id {kid!r}")
        return self._keys[kid]


_override: Verifier | None = None


def set_key_source(keys: KeySource | None, issuer: str = "") -> None:
    """Swap in other keys (tests), or go back to the settings with None."""
    global _override
    _override = Verifier(keys, issuer) if keys is not None else None


@cache
def _supabase_verifier(supabase_url: str) -> Verifier:
    # Cached for 5 minutes, and fetched again when a token names a key it hasn't seen, at
    # most every 30 seconds, so tokens with made-up key ids can't make it fetch on every request.
    keys = jwt.PyJWKClient(
        f"{supabase_url}{JWKS_PATH}",
        cache_jwk_set=True,
        lifespan=300,
        cooldown_duration=30,
        timeout=10,
    )
    return Verifier(keys, f"{supabase_url}/auth/v1")


def verifier() -> Verifier | None:
    if _override is not None:
        return _override
    if config.test_mode():
        from accountable import fake_auth

        return fake_auth.VERIFIER
    url = config.supabase_url()
    return _supabase_verifier(url) if url else None


def verify(token: str, check: Verifier | None = None) -> dict[str, Any]:
    """The token's claims, or 401 when it isn't a valid Supabase access token."""
    check = check or verifier()
    if check is None:
        raise not_signed_in()
    try:
        key = check.keys.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            key.key,
            algorithms=ALGORITHMS,
            audience=AUDIENCE,
            issuer=check.issuer,
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except jwt.PyJWTError as exc:
        raise not_signed_in() from exc


def remember(claims: dict[str, Any]) -> users.User:
    """Keep the person's users row up to date, in its own short transaction."""
    engine = db.get_engine()
    try:
        with engine.begin() as conn:
            return users.upsert(conn, claims)
    except IntegrityError:
        # Another request from the same person added the row a moment ago.
        with engine.begin() as conn:
            return users.upsert(conn, claims)


bearer = HTTPBearer(auto_error=False)


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> users.User:
    if credentials is None:
        raise not_signed_in()
    return remember(verify(credentials.credentials))


# The signed-in person, for route parameters.
CurrentUser = Annotated[users.User, Depends(current_user)]


class AuthConfig(BaseModel):
    """What the sign-in screen needs; both are public. Null when not set (R38)."""

    supabase_url: str | None
    publishable_key: str | None


class Me(BaseModel):
    id: str
    email: str | None
    name: str


router = APIRouter(tags=["auth"])


@router.get("/me", response_model=Me)
def read_me(user: CurrentUser):
    return Me(id=user.id, email=user.email, name=user.name)
