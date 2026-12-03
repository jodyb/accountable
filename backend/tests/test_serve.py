"""One server for the built frontend and the API (R49)."""

import pytest
from fastapi.testclient import TestClient

from accountable import config
from accountable.main import create_app
from tests.factories import LOCAL


@pytest.fixture
def dist(tmp_path, monkeypatch):
    built = tmp_path / "dist"
    (built / "assets").mkdir(parents=True)
    (built / "index.html").write_text("<!doctype html><title>Accountable</title>")
    (built / "assets" / "app.js").write_text("console.log('app')")
    (built / "favicon.svg").write_text("<svg/>")
    (tmp_path / "secret.txt").write_text("outside dist")
    monkeypatch.setattr(config, "frontend_dist", lambda: built)
    return built


@pytest.fixture
def served(engine, dist) -> TestClient:
    return TestClient(create_app(), base_url=LOCAL)


@pytest.mark.parametrize("path", ["/", "/deals/3", "/organizations", "/pipeline?x=1"])
def test_app_pages_get_index_html(served, path):
    response = served.get(path)
    assert response.status_code == 200
    assert "<title>Accountable</title>" in response.text


def test_files_are_served(served):
    assert served.get("/assets/app.js").text == "console.log('app')"
    assert served.get("/favicon.svg").text == "<svg/>"


def test_nothing_outside_dist_is_served(served):
    response = served.get("/..%2Fsecret.txt")
    assert "outside dist" not in response.text


def test_unknown_api_paths_stay_json_404s(served):
    for path in ("/api/unknown", "/api"):
        response = served.get(path)
        assert response.status_code == 404
        assert response.json() == {"detail": "Not Found"}


def test_without_a_build_nothing_is_mounted(engine, tmp_path, monkeypatch):
    monkeypatch.setattr(config, "frontend_dist", lambda: tmp_path / "missing")
    client = TestClient(create_app(), base_url=LOCAL)
    assert client.get("/").status_code == 404
    assert client.get("/deals/3").status_code == 404
