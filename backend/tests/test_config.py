"""Settings from the environment, and the one combination the backend refuses."""

import pytest

from accountable import config
from accountable.main import create_app


def test_an_empty_database_url_counts_as_unset(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "")
    assert config.database_url() is None
    monkeypatch.setenv("DATABASE_URL", "postgresql://user@db.invalid:5432/d")
    assert config.database_url() == "postgresql://user@db.invalid:5432/d"


def test_supabase_settings(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://abc.supabase.co/")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x")
    assert config.supabase_url() == "https://abc.supabase.co"
    assert config.publishable_key() == "sb_publishable_x"
    monkeypatch.setenv("SUPABASE_URL", "")
    assert config.supabase_url() is None


def test_allowed_hosts_are_local_unless_render_names_the_service(monkeypatch):
    assert config.allowed_hosts() == ["localhost", "127.0.0.1"]
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable.onrender.com")
    assert config.allowed_hosts() == ["localhost", "127.0.0.1", "accountable.onrender.com"]


def test_test_mode_refuses_to_start_with_a_database_url(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST", "1")
    monkeypatch.setenv("DATABASE_URL", "postgresql://user@db.invalid:5432/d")
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        create_app()


def test_test_mode_alone_starts(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST", "1")
    monkeypatch.setenv("DATABASE_URL", "")
    create_app()
