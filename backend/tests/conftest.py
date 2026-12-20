"""Shared pytest fixtures providing an isolated seeded SQLite test database and FastAPI client."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.db.base import Base
from app.db.seed import reset_and_seed_db
from app.db.session import create_db_engine, get_db
from app.main import app


@pytest.fixture(scope="session")
def test_db_path(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return tmp_path_factory.mktemp("stratos_db") / "test_stratos.db"


@pytest.fixture(scope="session")
def test_engine(test_db_path: Path):
    eng = create_db_engine(f"sqlite:///{test_db_path.as_posix()}")
    Base.metadata.create_all(bind=eng)
    TestSession = sessionmaker(bind=eng, autocommit=False, autoflush=False, class_=Session)
    with TestSession() as db:
        reset_and_seed_db(db, drop_tables=True)
    return eng


@pytest.fixture()
def db_session(test_engine) -> Generator[Session, None, None]:
    TestSession = sessionmaker(bind=test_engine, autocommit=False, autoflush=False, class_=Session)
    db = TestSession()
    try:
        yield db
    finally:
        db.close()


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
