"""Shared pytest fixtures providing an isolated seeded PostgreSQL test database and FastAPI client."""

from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.orm import Session, sessionmaker

from app import main as app_main
from app.core.config import settings
from app.db.migrations import drop_all_tables_and_alembic, upgrade_db_to_head
from app.db.seed import reset_and_seed_db
from app.db.session import create_db_engine, ensure_database_exists, get_db, wait_for_db
from app.main import app
from app.services.decision_advisor import clear_advisor_cache


def _resolve_test_database_url() -> str:
    explicit = os.getenv("TEST_DATABASE_URL", "").strip() or settings.test_database_url.strip()
    if explicit:
        return explicit
    base_url = make_url(settings.database_url)
    db_name = base_url.database or "stratos"
    test_db_name = db_name if db_name.endswith("_test") else f"{db_name}_test"
    return base_url.set(database=test_db_name).render_as_string(hide_password=False)


@pytest.fixture(scope="session")
def test_engine() -> Generator[Engine, None, None]:
    test_url = _resolve_test_database_url()
    ensure_database_exists(test_url)
    eng = create_db_engine(test_url)
    wait_for_db(eng)
    drop_all_tables_and_alembic(eng)
    upgrade_db_to_head(eng)
    test_session_factory = sessionmaker(bind=eng, autocommit=False, autoflush=False, class_=Session)
    with test_session_factory() as db:
        reset_and_seed_db(db, drop_tables=False)

    orig_url = settings.database_url
    orig_engine = app_main.engine
    orig_session_local = app_main.SessionLocal
    orig_llm_api_key = settings.llm_api_key
    orig_llm_base_url = settings.llm_base_url
    orig_llm_model = settings.llm_model
    orig_llm_fallback_models = settings.llm_fallback_models
    settings.database_url = test_url
    settings.llm_api_key = ""
    settings.llm_base_url = ""
    settings.llm_model = ""
    settings.llm_fallback_models = ""
    app_main.engine = eng
    app_main.SessionLocal = test_session_factory
    try:
        yield eng
    finally:
        settings.database_url = orig_url
        settings.llm_api_key = orig_llm_api_key
        settings.llm_base_url = orig_llm_base_url
        settings.llm_model = orig_llm_model
        settings.llm_fallback_models = orig_llm_fallback_models
        app_main.engine = orig_engine
        app_main.SessionLocal = orig_session_local
        eng.dispose()


@pytest.fixture()
def db_session(test_engine: Engine) -> Generator[Session, None, None]:
    conn = test_engine.connect()
    outer_tx = conn.begin()
    transactional_factory = sessionmaker(
        bind=conn,
        autocommit=False,
        autoflush=False,
        join_transaction_mode="create_savepoint",
        class_=Session,
    )
    db = transactional_factory()
    prev_session_local = app_main.SessionLocal
    app_main.SessionLocal = transactional_factory
    try:
        yield db
    finally:
        db.close()
        outer_tx.rollback()
        conn.close()
        app_main.SessionLocal = prev_session_local


@pytest.fixture(autouse=True)
def isolated_runtime_state(tmp_path: Path) -> Generator[Path, None, None]:
    orig_dir = settings.runtime_state_dir
    orig_demo_enabled = settings.demo_login_enabled
    orig_advisor_online = settings.advisor_online_enabled
    orig_advisor_ttl = settings.advisor_cache_ttl_seconds
    settings.runtime_state_dir = str(tmp_path)
    settings.demo_login_enabled = True
    settings.advisor_online_enabled = False
    settings.advisor_cache_ttl_seconds = 1800
    clear_advisor_cache()
    try:
        yield tmp_path
    finally:
        clear_advisor_cache()
        settings.runtime_state_dir = orig_dir
        settings.demo_login_enabled = orig_demo_enabled
        settings.advisor_online_enabled = orig_advisor_online
        settings.advisor_cache_ttl_seconds = orig_advisor_ttl


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def auth_headers(client: TestClient, role: str) -> dict[str, str]:
    res = client.post("/api/v1/auth/demo-login", json={"role": role})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
