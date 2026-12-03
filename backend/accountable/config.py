"""Settings, read from the environment."""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_DIR = BACKEND_DIR.parent
DEFAULT_DB = BACKEND_DIR / "data" / "accountable.db"
ALEMBIC_INI = BACKEND_DIR / "alembic.ini"
# Host names the API answers to. Vite's proxy passes on the browser's localhost host.
LOCAL_HOSTS = ("localhost", "127.0.0.1")


def _setting(name: str) -> str | None:
    """An environment setting, with an empty value counting as unset."""
    return os.environ.get(name) or None


def db_path() -> Path:
    """The SQLite file. Tests point ACCOUNTABLE_DB at a temp file."""
    return Path(os.environ.get("ACCOUNTABLE_DB", DEFAULT_DB)).resolve()


def db_url(path: Path | None = None) -> str:
    return f"sqlite:///{path or db_path()}"


def database_url() -> str | None:
    """Supabase Postgres, when set (on Render and with `npm start`)."""
    return _setting("DATABASE_URL")


def supabase_url() -> str | None:
    url = _setting("SUPABASE_URL")
    return url.rstrip("/") if url else None


def publishable_key() -> str | None:
    return _setting("SUPABASE_PUBLISHABLE_KEY")


def allowed_hosts() -> list[str]:
    """Local names, plus the service's own name on Render."""
    render_host = _setting("RENDER_EXTERNAL_HOSTNAME")
    return [*LOCAL_HOSTS, render_host] if render_host else list(LOCAL_HOSTS)


def frontend_dist() -> Path:
    """The built frontend, served by the backend when it exists (`npm run build`)."""
    return REPO_DIR / "frontend" / "dist"


def test_mode() -> bool:
    """The reseed route and the stand-in sign-in. Only Playwright and dev:test set it."""
    return os.environ.get("ACCOUNTABLE_TEST") == "1"


def check() -> None:
    """Refuse settings that could let test mode touch the shared data."""
    if test_mode() and database_url():
        raise RuntimeError("ACCOUNTABLE_TEST=1 can't run with DATABASE_URL set. Unset one of them.")
