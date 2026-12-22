"""Tests for Alembic migrations, TIMESTAMPTZ columns, legacy upgrade path, and pytest isolation."""

from __future__ import annotations

from datetime import UTC, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.db.base import Base
from app.db.migrations import TIMESTAMP_COLUMNS, downgrade_db_to_base, upgrade_db_to_head
from app.models.entities import (
    AlertThreshold,
    Anomaly,
    AuditLog,
    Company,
    FinancialRecord,
    ForecastRun,
    Report,
    Scenario,
    User,
)
from tests.conftest import auth_headers

EXPECTED_HEAD_REVISION = "0001_initial_stratos_schema"
EXPECTED_TABLES = {
    "roles",
    "users",
    "companies",
    "financial_records",
    "macro_indicators",
    "alert_thresholds",
    "anomalies",
    "forecast_runs",
    "scenarios",
    "reports",
    "audit_logs",
}

ISOLATION_COMPANY_A = "ephemeral-isolation-alpha"
ISOLATION_USER_A = "isolation.alpha@stratos.local"
ISOLATION_COMPANY_B = "ephemeral-isolation-beta"
ISOLATION_USER_B = "isolation.beta@stratos.local"


def test_alembic_version_is_at_head_and_all_tables_exist(db_session: Session) -> None:
    bind = db_session.get_bind()
    tables = set(inspect(bind).get_table_names())
    assert "alembic_version" in tables
    assert EXPECTED_TABLES.issubset(tables)

    versions = db_session.execute(text("SELECT version_num FROM alembic_version")).scalars().all()
    assert versions == [EXPECTED_HEAD_REVISION]


def test_all_twelve_timestamp_columns_are_timestamptz_and_orm_returns_aware_utc(
    db_session: Session,
) -> None:
    assert len(TIMESTAMP_COLUMNS) == 12

    rows = db_session.execute(
        text(
            "SELECT table_name, column_name, data_type "
            "FROM information_schema.columns "
            "WHERE table_schema = current_schema()"
        )
    ).all()
    column_types = {(str(r[0]), str(r[1])): str(r[2]) for r in rows}

    for table_name, column_name in TIMESTAMP_COLUMNS:
        assert column_types.get((table_name, column_name)) == "timestamp with time zone", (
            f"Expected {table_name}.{column_name} to be timestamp with time zone, "
            f"got {column_types.get((table_name, column_name))!r}"
        )

    # Verify ORM instances return timezone-aware UTC datetimes
    user = db_session.query(User).first()
    company = db_session.query(Company).first()
    fin_rec = db_session.query(FinancialRecord).first()
    threshold = db_session.query(AlertThreshold).first()
    anomaly = db_session.query(Anomaly).first()
    scenario = db_session.query(Scenario).first()
    report = db_session.query(Report).first()
    audit_log = db_session.query(AuditLog).first()

    assert all(
        obj is not None
        for obj in (user, company, fin_rec, threshold, anomaly, scenario, report, audit_log)
    )

    # Create a ForecastRun inside this test's savepoint to verify its timestamp too
    run = ForecastRun(
        company_id=company.id,  # type: ignore[union-attr]
        created_by_id=user.id,  # type: ignore[union-attr]
        target_metric="revenue",
        model_name="Ridge",
        horizon_months=3,
        mape=2.5,
        mae=1.1,
        r2_score=0.91,
    )
    db_session.add(run)
    db_session.commit()
    db_session.refresh(run)

    timestamps = [
        user.created_at,  # type: ignore[union-attr]
        company.created_at,  # type: ignore[union-attr]
        fin_rec.created_at,  # type: ignore[union-attr]
        threshold.updated_at,  # type: ignore[union-attr]
        anomaly.detected_at,  # type: ignore[union-attr]
        anomaly.updated_at,  # type: ignore[union-attr]
        run.created_at,
        scenario.created_at,  # type: ignore[union-attr]
        scenario.updated_at,  # type: ignore[union-attr]
        report.created_at,  # type: ignore[union-attr]
        report.updated_at,  # type: ignore[union-attr]
        audit_log.created_at,  # type: ignore[union-attr]
    ]
    for ts in timestamps:
        assert ts.tzinfo is not None, f"Expected aware datetime, got naive {ts!r}"
        assert ts.utcoffset() == timedelta(0)
        assert ts.astimezone(UTC).tzinfo is not None


def test_seeded_draft_report_authored_by_analyst(db_session: Session) -> None:
    reports = db_session.query(Report).all()
    assert len(reports) == 3

    analyst = db_session.query(User).filter(User.email == "analyst@stratos.local").one()
    draft = (
        db_session.query(Report)
        .filter(Report.title == "Competitor Landscape: Vanguard Tech vs Horizon Systems")
        .one()
    )
    assert draft.status == "draft"
    assert draft.author_id == analyst.id


def test_transactional_isolation_step_a_creates_and_verifies_clean_from_b(
    client: TestClient,
) -> None:
    headers = auth_headers(client, "admin")

    companies = client.get("/api/v1/admin/companies", headers=headers).json()
    users = client.get("/api/v1/admin/users", headers=headers).json()
    assert all(c["slug"] != ISOLATION_COMPANY_A for c in companies)
    assert all(c["slug"] != ISOLATION_COMPANY_B for c in companies)
    assert all(u["email"] != ISOLATION_USER_A for u in users)
    assert all(u["email"] != ISOLATION_USER_B for u in users)

    comp_res = client.post(
        "/api/v1/admin/companies",
        json={
            "slug": ISOLATION_COMPANY_A,
            "name": "Ephemeral Isolation Alpha",
            "ticker": "EISA",
            "sector": "Testing",
            "headquarters": "Testville",
        },
        headers=headers,
    )
    assert comp_res.status_code == 201, comp_res.text

    user_res = client.post(
        "/api/v1/admin/users",
        json={
            "email": ISOLATION_USER_A,
            "password": "Isolation2026!",
            "full_name": "Alpha Isolation User",
            "department": "QA",
            "role_code": "analyst",
        },
        headers=headers,
    )
    assert user_res.status_code == 201, user_res.text

    # Confirm mutations are visible inside the same test
    after_companies = client.get("/api/v1/admin/companies", headers=headers).json()
    after_users = client.get("/api/v1/admin/users", headers=headers).json()
    assert any(c["slug"] == ISOLATION_COMPANY_A for c in after_companies)
    assert any(u["email"] == ISOLATION_USER_A for u in after_users)


def test_transactional_isolation_step_b_sees_rollback_of_a(
    client: TestClient,
) -> None:
    headers = auth_headers(client, "admin")

    companies = client.get("/api/v1/admin/companies", headers=headers).json()
    users = client.get("/api/v1/admin/users", headers=headers).json()
    assert all(c["slug"] != ISOLATION_COMPANY_A for c in companies)
    assert all(c["slug"] != ISOLATION_COMPANY_B for c in companies)
    assert all(u["email"] != ISOLATION_USER_A for u in users)
    assert all(u["email"] != ISOLATION_USER_B for u in users)

    comp_res = client.post(
        "/api/v1/admin/companies",
        json={
            "slug": ISOLATION_COMPANY_B,
            "name": "Ephemeral Isolation Beta",
            "ticker": "EISB",
            "sector": "Testing",
            "headquarters": "Testville",
        },
        headers=headers,
    )
    assert comp_res.status_code == 201, comp_res.text

    user_res = client.post(
        "/api/v1/admin/users",
        json={
            "email": ISOLATION_USER_B,
            "password": "Isolation2026!",
            "full_name": "Beta Isolation User",
            "department": "QA",
            "role_code": "executive",
        },
        headers=headers,
    )
    assert user_res.status_code == 201, user_res.text

    after_companies = client.get("/api/v1/admin/companies", headers=headers).json()
    after_users = client.get("/api/v1/admin/users", headers=headers).json()
    assert any(c["slug"] == ISOLATION_COMPANY_B for c in after_companies)
    assert any(u["email"] == ISOLATION_USER_B for u in after_users)


def test_alembic_upgrade_downgrade_and_legacy_pre_alembic_schema_upgrade(
    test_engine: Engine,
) -> None:
    schema_name = "fix01_alembic_verify"
    with test_engine.begin() as setup_conn:
        setup_conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema_name}" CASCADE'))
        setup_conn.execute(text(f'CREATE SCHEMA "{schema_name}"'))

    try:
        # 1. Fresh upgrade -> head -> downgrade -> base -> upgrade -> head
        with test_engine.begin() as conn:
            conn.execute(text(f'SET LOCAL search_path TO "{schema_name}"'))
            upgrade_db_to_head(conn)
            tables_after_up = set(inspect(conn).get_table_names(schema=schema_name))
            assert EXPECTED_TABLES.issubset(tables_after_up)
            assert "alembic_version" in tables_after_up

            downgrade_db_to_base(conn)
            tables_after_down = set(inspect(conn).get_table_names(schema=schema_name))
            assert not EXPECTED_TABLES.intersection(tables_after_down)

            upgrade_db_to_head(conn)
            ver = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
            assert ver == EXPECTED_HEAD_REVISION

        # 2. Legacy pre-Alembic schema (has tables + naive timestamps, no alembic_version)
        with test_engine.begin() as conn:
            conn.execute(text(f'DROP SCHEMA "{schema_name}" CASCADE'))
            conn.execute(text(f'CREATE SCHEMA "{schema_name}"'))
            conn.execute(text(f'SET LOCAL search_path TO "{schema_name}"'))
            Base.metadata.create_all(bind=conn)
            for table_name, column_name in TIMESTAMP_COLUMNS:
                conn.execute(
                    text(
                        f'ALTER TABLE "{table_name}" '
                        f'ALTER COLUMN "{column_name}" TYPE TIMESTAMP WITHOUT TIME ZONE'
                    )
                )
            conn.execute(
                text(
                    "INSERT INTO roles (code, name, description) "
                    "VALUES ('admin', 'System Administrator', 'Legacy role')"
                )
            )
            conn.execute(
                text(
                    "INSERT INTO companies (slug, name, ticker, sector, headquarters, is_primary, brand_color, created_at) "
                    "VALUES ('legacy-co', 'Legacy Co', 'LGCY', 'Tech', 'NYC', true, '#111111', TIMESTAMP '2025-01-15 12:30:00')"
                )
            )

            upgrade_db_to_head(conn)

            ver = conn.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
            assert ver == EXPECTED_HEAD_REVISION

            rows = conn.execute(
                text(
                    "SELECT table_name, column_name, data_type "
                    "FROM information_schema.columns "
                    "WHERE table_schema = current_schema()"
                )
            ).all()
            col_types = {(str(r[0]), str(r[1])): str(r[2]) for r in rows}
            for table_name, column_name in TIMESTAMP_COLUMNS:
                assert col_types[(table_name, column_name)] == "timestamp with time zone"

            ts = conn.execute(
                text("SELECT created_at FROM companies WHERE slug = 'legacy-co'")
            ).scalar_one()
            assert ts.tzinfo is not None
            assert ts.utcoffset() == timedelta(0)
            assert ts.year == 2025 and ts.month == 1 and ts.day == 15 and ts.hour == 12
    finally:
        with test_engine.begin() as cleanup_conn:
            cleanup_conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema_name}" CASCADE'))
