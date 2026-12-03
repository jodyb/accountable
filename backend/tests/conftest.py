"""Each test gets its own migrated temp database and a signed-in test client on it."""

import os
import shutil
import tempfile
from pathlib import Path

# Before anything imports the app: never touch the real database, Supabase or test mode,
# whatever .env or the shell holds.
for name in (
    "DATABASE_URL",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "ACCOUNTABLE_TEST",
    "RENDER_EXTERNAL_HOSTNAME",
):
    os.environ.pop(name, None)
os.environ["ACCOUNTABLE_DB"] = str(
    Path(tempfile.mkdtemp(prefix="accountable-tests-")) / "unused.db"
)

import pytest
from fastapi.testclient import TestClient

from accountable import auth, config, db, migrate
from accountable.main import create_app
from tests.factories import LOCAL, TEST_ISSUER, TEST_KEYS, signed_in

# Unit tests run in under a second each on this computer; CI's machine is slower.
TIME_LIMIT_SECONDS = 1.0


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    report = outcome.get_result()
    if (
        call.when == "call"
        and report.passed
        and call.duration >= TIME_LIMIT_SECONDS
        and not os.environ.get("CI")
    ):
        report.outcome = "failed"
        report.longrepr = (
            f"Took {call.duration:.2f}s; unit tests must take under {TIME_LIMIT_SECONDS}s."
        )


@pytest.fixture(scope="session", autouse=True)
def test_keys():
    """Tokens in tests are signed with a key of their own, never checked against Supabase."""
    auth.set_key_source(TEST_KEYS, TEST_ISSUER)
    yield
    auth.set_key_source(None)


@pytest.fixture(autouse=True)
def no_frontend_build(monkeypatch, tmp_path):
    """Tests see no built frontend unless they make one, whatever `npm run build` left on disk."""
    monkeypatch.setattr(config, "frontend_dist", lambda: tmp_path / "no-build")


@pytest.fixture(scope="session")
def template_db(tmp_path_factory) -> Path:
    """Migrated once, copied for each test."""
    path = tmp_path_factory.mktemp("template") / "template.db"
    engine = db.make_engine(path)
    migrate.upgrade(engine)
    engine.dispose()
    return path


@pytest.fixture
def db_file(template_db, tmp_path, monkeypatch) -> Path:
    path = tmp_path / "test.db"
    shutil.copy(template_db, path)
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    return path


@pytest.fixture
def engine(db_file):
    eng = db.make_engine(db_file)
    db.set_engine(eng)
    yield eng
    eng.dispose()
    db.set_engine(None)


@pytest.fixture
def client(engine) -> TestClient:
    """Signed in as the test user. No lifespan: the database is already migrated and empty."""
    return signed_in(create_app())


@pytest.fixture
def anon_client(engine) -> TestClient:
    """Sends no token."""
    return TestClient(create_app(), base_url=LOCAL)
