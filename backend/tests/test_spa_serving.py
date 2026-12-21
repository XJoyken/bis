"""Unit tests for optional SPA static asset serving and path traversal guards."""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import DEFAULT_JWT_SECRET, Settings
from app.main import mount_frontend_spa


def _build_spa_app(dist_dir: Path) -> FastAPI:
    test_app = FastAPI(title="StratOS SPA Test")

    @test_app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @test_app.get("/api/v1/ping")
    def ping() -> dict[str, str]:
        return {"pong": "true"}

    @test_app.post("/api/v1/submit")
    def submit() -> dict[str, str]:
        return {"ok": "true"}

    mounted = mount_frontend_spa(test_app, dist_dir)
    assert mounted is True
    return test_app


def _create_dist_fixture(tmp_path: Path) -> tuple[Path, Path]:
    secret_file = tmp_path / "secret.txt"
    secret_file.write_text("TOP_SECRET_VALUE", encoding="utf-8")

    dist_dir = tmp_path / "dist"
    assets_dir = dist_dir / "assets"
    assets_dir.mkdir(parents=True)

    (dist_dir / "index.html").write_text(
        "<!doctype html><html><body><div id='root'>StratOS SPA</div></body></html>",
        encoding="utf-8",
    )
    (dist_dir / "robots.txt").write_text("User-agent: *\nAllow: /\n", encoding="utf-8")
    (assets_dir / "app-abc123.js").write_text("console.log('stratos');\n", encoding="utf-8")
    (assets_dir / "app-abc123.css").write_text("body { margin: 0; }\n", encoding="utf-8")
    return dist_dir, secret_file


def test_mount_frontend_spa_skips_empty_or_invalid_dirs(tmp_path: Path) -> None:
    test_app = FastAPI()
    assert mount_frontend_spa(test_app, "") is False
    assert mount_frontend_spa(test_app, "   ") is False
    assert mount_frontend_spa(test_app, tmp_path / "does-not-exist") is False

    empty_dir = tmp_path / "empty"
    empty_dir.mkdir()
    assert mount_frontend_spa(test_app, empty_dir) is False


def test_spa_routes_and_static_assets(tmp_path: Path) -> None:
    dist_dir, _ = _create_dist_fixture(tmp_path)
    client = TestClient(_build_spa_app(dist_dir))

    for route in ("/", "/login", "/dashboard", "/anomalies", "/scenarios", "/reports", "/admin", "/nested/view"):
        res = client.get(route)
        assert res.status_code == 200, route
        assert "text/html" in res.headers["content-type"]
        assert res.headers.get("cache-control") == "no-cache"
        assert "StratOS SPA" in res.text

    head_res = client.head("/dashboard")
    assert head_res.status_code == 200

    js_res = client.get("/assets/app-abc123.js")
    assert js_res.status_code == 200
    assert "console.log('stratos')" in js_res.text

    css_res = client.get("/assets/app-abc123.css")
    assert css_res.status_code == 200
    assert "margin: 0" in css_res.text

    missing_asset = client.get("/assets/missing-chunk.js")
    assert missing_asset.status_code == 404
    assert "StratOS SPA" not in missing_asset.text

    robots_res = client.get("/robots.txt")
    assert robots_res.status_code == 200
    assert "User-agent: *" in robots_res.text


def test_api_health_and_404_semantics_preserved(tmp_path: Path) -> None:
    dist_dir, _ = _create_dist_fixture(tmp_path)
    client = TestClient(_build_spa_app(dist_dir))

    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/api/v1/ping").json() == {"pong": "true"}
    assert client.get("/openapi.json").status_code == 200

    # Wrong method on an existing API route must remain 405, not 404 or SPA HTML.
    method_res = client.get("/api/v1/submit")
    assert method_res.status_code == 405

    # Unknown /api paths must return JSON 404 across HTTP methods.
    for method, path in (
        ("GET", "/api"),
        ("GET", "/api/"),
        ("GET", "/api/unknown"),
        ("GET", "/api/v1/does-not-exist"),
        ("POST", "/api/v1/does-not-exist"),
        ("DELETE", "/api/v1/does-not-exist"),
    ):
        res = client.request(method, path)
        assert res.status_code == 404, f"{method} {path}"
        assert res.headers["content-type"].startswith("application/json")
        assert res.json() == {"detail": "Not Found"}


def test_path_traversal_and_symlink_escape_blocked(tmp_path: Path) -> None:
    dist_dir, secret_file = _create_dist_fixture(tmp_path)
    escaped_link = dist_dir / "leak.txt"
    escaped_link.symlink_to(secret_file)
    escaped_asset_link = dist_dir / "assets" / "leak.js"
    escaped_asset_link.symlink_to(secret_file)

    client = TestClient(_build_spa_app(dist_dir), raise_server_exceptions=False)

    for probe in (
        "/%2e%2e/secret.txt",
        "/..%2fsecret.txt",
        "/assets/%2e%2e/%2e%2e/secret.txt",
        "/foo/..%5c..%5csecret.txt",
        "/leak.txt",
        "/assets/leak.js",
        "/a%00b",
        "/" + "a" * 300,
        "/" + ("a" * 200 + "/") * 25,
        "/assets/" + "a" * 300,
    ):
        res = client.get(probe)
        assert res.status_code == 404, f"probe={probe[:40]} got {res.status_code}: {res.text}"
        assert "TOP_SECRET_VALUE" not in res.text


def test_spa_edge_cases_and_blank_jwt_secret_fallback(tmp_path: Path) -> None:
    # Minimal dist dir without an assets/ subdirectory
    minimal_dist = tmp_path / "minimal"
    minimal_dist.mkdir()
    (minimal_dist / "index.html").write_text("<html>Minimal SPA</html>", encoding="utf-8")

    client = TestClient(_build_spa_app(minimal_dist))
    index_res = client.get("/index.html")
    assert index_res.status_code == 200
    assert index_res.headers.get("cache-control") == "no-cache"

    # Missing asset path must still 404 even when assets/ dir does not exist
    assert client.get("/assets/bundle.js").status_code == 404
    # Non-GET/HEAD requests on SPA paths return 405
    assert client.post("/dashboard").status_code == 405

    # Blank JWT_SECRET falls back to safe non-empty default
    blank_settings = Settings(_env_file=None, jwt_secret="")
    assert blank_settings.jwt_secret == DEFAULT_JWT_SECRET
    custom_settings = Settings(_env_file=None, jwt_secret="  custom-prod-secret-value-1234567890  ")
    assert custom_settings.jwt_secret == "custom-prod-secret-value-1234567890"
