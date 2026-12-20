"""Phase 1 foundation tests: seed determinism, JWT auth, quick demo login, profile, and RBAC 403."""

from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.db.seed import DEMO_PASSWORD, reset_and_seed_db
from app.models.entities import Anomaly, Company, FinancialRecord, MacroIndicator, Report, Scenario, User
from tests.conftest import auth_headers


def test_healthcheck(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_seed_dataset_completeness_and_idempotency(db_session: Session) -> None:
    counts_first = reset_and_seed_db(db_session, drop_tables=True)
    counts_second = reset_and_seed_db(db_session, drop_tables=True)
    assert counts_first == counts_second
    assert db_session.query(User).count() == 3
    assert db_session.query(Company).count() == 4
    assert db_session.query(MacroIndicator).count() == 288
    assert db_session.query(FinancialRecord).count() == 2592
    assert db_session.query(Anomaly).count() >= 5
    assert db_session.query(Scenario).count() >= 3
    assert db_session.query(Report).count() >= 3


def test_demo_accounts_and_password_login(client: TestClient) -> None:
    demo_res = client.get("/api/v1/auth/demo-accounts")
    assert demo_res.status_code == 200
    accounts = demo_res.json()
    assert [a["role_code"] for a in accounts] == ["executive", "analyst", "admin"]

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "ceo@stratos.local", "password": DEMO_PASSWORD},
    )
    assert login_res.status_code == 200
    body = login_res.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["role_code"] == "executive"

    bad_res = client.post(
        "/api/v1/auth/login",
        json={"email": "ceo@stratos.local", "password": "wrong-password"},
    )
    assert bad_res.status_code == 401


def test_profile_locale_update_and_companies_list(client: TestClient) -> None:
    headers = auth_headers(client, "analyst")
    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "analyst@stratos.local"

    patch_res = client.patch("/api/v1/auth/me", json={"preferred_locale": "ru"}, headers=headers)
    assert patch_res.status_code == 200
    assert patch_res.json()["preferred_locale"] == "ru"

    # Restore English locale for clean baseline
    client.patch("/api/v1/auth/me", json={"preferred_locale": "en"}, headers=headers)

    comp_res = client.get("/api/v1/dashboard/companies", headers=headers)
    assert comp_res.status_code == 200
    companies = comp_res.json()
    assert len(companies) == 4
    assert companies[0]["is_primary"] is True


def test_admin_rbac_enforces_401_and_403(client: TestClient) -> None:
    # Unauthenticated -> 401
    assert client.get("/api/v1/admin/status").status_code == 401

    # Executive & Analyst -> 403 Forbidden
    for non_admin_role in ("executive", "analyst"):
        headers = auth_headers(client, non_admin_role)
        res = client.get("/api/v1/admin/status", headers=headers)
        assert res.status_code == 403, f"Expected 403 for {non_admin_role}, got {res.status_code}"

    # Admin -> 200 OK
    admin_headers = auth_headers(client, "admin")
    ok_res = client.get("/api/v1/admin/status", headers=admin_headers)
    assert ok_res.status_code == 200
    assert ok_res.json()["admin_email"] == "admin@stratos.local"
