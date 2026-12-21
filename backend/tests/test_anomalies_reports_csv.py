"""WP-02 tests: IsolationForest + Z-score anomaly scan, triage RBAC, reports CRUD/export, and CSV import."""

from __future__ import annotations

from collections.abc import Generator
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.db.seed import reset_and_seed_db
from app.models.entities import Anomaly, AuditLog, Company, FinancialRecord, Scenario, User
from tests.conftest import auth_headers


@pytest.fixture(autouse=True)
def _clean_seeded_db(db_session: Session) -> Generator[None, None, None]:
    reset_and_seed_db(db_session, drop_tables=True)
    yield
    reset_and_seed_db(db_session, drop_tables=True)


def _get_company(db_session: Session, slug: str = "apex-dynamics") -> Company:
    comp = db_session.query(Company).filter(Company.slug == slug).first()
    assert comp is not None
    return comp


def test_list_anomalies_filters_and_counts(client: TestClient, db_session: Session) -> None:
    apex = _get_company(db_session, "apex-dynamics")
    exec_headers = auth_headers(client, "executive")

    res = client.get(f"/api/v1/anomalies?company_id={apex.id}", headers=exec_headers)
    assert res.status_code == 200, res.text
    payload = res.json()
    assert len(payload["items"]) >= 4
    assert sum(payload["counts_by_severity"].values()) == len(payload["items"])
    assert sum(payload["counts_by_status"].values()) == len(payload["items"])
    assert len(payload["assignable_analysts"]) == 2
    assert {a["role_code"] for a in payload["assignable_analysts"]} == {"analyst", "admin"}

    crit_res = client.get(
        f"/api/v1/anomalies?company_id={apex.id}&severity=critical&status=open",
        headers=exec_headers,
    )
    assert crit_res.status_code == 200
    crit_items = crit_res.json()["items"]
    assert len(crit_items) >= 1
    assert all(item["severity"] == "critical" and item["status"] == "open" for item in crit_items)


def test_anomaly_scan_isolation_forest_zscore_and_idempotency(
    client: TestClient,
    db_session: Session,
) -> None:
    apex = _get_company(db_session, "apex-dynamics")

    # Executive must receive 403 Forbidden on scan
    exec_headers = auth_headers(client, "executive")
    forbidden_res = client.post(
        "/api/v1/anomalies/scan",
        json={"company_id": apex.id},
        headers=exec_headers,
    )
    assert forbidden_res.status_code == 403

    # Inject a brand-new distressed financial record so ML + rules definitely detect a new anomaly
    distressed = FinancialRecord(
        company_id=apex.id,
        period_date=date(2027, 1, 1),
        region="Europe",
        product_line="Enterprise Cloud",
        revenue_actual=4.2,
        revenue_plan=12.0,
        cogs=3.9,
        opex=3.2,
        ebitda=-2.9,
        net_profit_actual=-3.1,
        net_profit_plan=3.4,
        operating_cash_flow=-1.8,
        sales_volume=233,
        market_share_pct=26.0,
    )
    db_session.add(distressed)
    db_session.commit()

    analyst_headers = auth_headers(client, "analyst")
    first_scan = client.post(
        "/api/v1/anomalies/scan",
        json={"company_id": apex.id},
        headers=analyst_headers,
    )
    assert first_scan.status_code == 200, first_scan.text
    body1 = first_scan.json()
    assert body1["scanned_records"] == 649  # 72 * 9 seeded + 1 distressed record
    assert body1["new_anomalies"] >= 1
    assert body1["total_open_anomalies"] >= 3

    # Verify the distressed record triggered real detections (including threshold / zscore / isolation_forest)
    detected_for_jan2027 = (
        db_session.query(Anomaly)
        .filter(
            Anomaly.company_id == apex.id,
            Anomaly.period_date == date(2027, 1, 1),
            Anomaly.region == "Europe",
            Anomaly.product_line == "Enterprise Cloud",
        )
        .all()
    )
    assert len(detected_for_jan2027) >= 1
    methods = {a.detection_method for a in detected_for_jan2027}
    assert methods.intersection({"isolation_forest", "rolling_zscore", "threshold_rule"})

    # Second scan must be strictly idempotent -> 0 new anomalies
    second_scan = client.post(
        "/api/v1/anomalies/scan",
        json={"company_id": apex.id},
        headers=analyst_headers,
    )
    assert second_scan.status_code == 200
    body2 = second_scan.json()
    assert body2["new_anomalies"] == 0
    assert body2["total_open_anomalies"] == body1["total_open_anomalies"]

    # Audit log must record ANOMALY_SCAN entries
    scan_logs = db_session.query(AuditLog).filter(AuditLog.action == "ANOMALY_SCAN").all()
    assert len(scan_logs) >= 2


def test_anomaly_triage_workflow_and_rbac(client: TestClient, db_session: Session) -> None:
    anomaly = db_session.query(Anomaly).filter(Anomaly.status == "open").first()
    assert anomaly is not None
    analyst_user = db_session.query(User).filter(User.email == "analyst@stratos.local").first()
    assert analyst_user is not None

    # Executive cannot triage -> 403
    exec_headers = auth_headers(client, "executive")
    forbidden = client.patch(
        f"/api/v1/anomalies/{anomaly.id}",
        json={"status": "investigating", "resolution_notes": "Attempt"},
        headers=exec_headers,
    )
    assert forbidden.status_code == 403

    # Analyst transitions open -> investigating -> mitigated with assignee and resolution notes
    analyst_headers = auth_headers(client, "analyst")
    step1 = client.patch(
        f"/api/v1/anomalies/{anomaly.id}",
        json={
            "status": "investigating",
            "assigned_to_id": analyst_user.id,
            "resolution_notes": "Auditing regional supplier invoices.",
        },
        headers=analyst_headers,
    )
    assert step1.status_code == 200, step1.text
    assert step1.json()["status"] == "investigating"
    assert step1.json()["assigned_to_id"] == analyst_user.id
    assert step1.json()["assigned_to_name"] == analyst_user.full_name

    step2 = client.patch(
        f"/api/v1/anomalies/{anomaly.id}",
        json={
            "status": "mitigated",
            "assigned_to_id": None,
            "resolution_notes": "Renegotiated unit pricing and closed variance.",
        },
        headers=analyst_headers,
    )
    assert step2.status_code == 200, step2.text
    assert step2.json()["status"] == "mitigated"
    assert step2.json()["assigned_to_id"] is None
    assert "Renegotiated unit pricing" in step2.json()["resolution_notes"]

    triage_logs = (
        db_session.query(AuditLog)
        .filter(AuditLog.action == "ANOMALY_TRIAGE", AuditLog.entity_id == str(anomaly.id))
        .all()
    )
    assert len(triage_logs) == 2


def test_reports_crud_autogenerate_export_and_rbac(client: TestClient, db_session: Session) -> None:
    apex = _get_company(db_session, "apex-dynamics")
    scenario = db_session.query(Scenario).filter(Scenario.company_id == apex.id).first()
    assert scenario is not None

    exec_headers = auth_headers(client, "executive")
    analyst_headers = auth_headers(client, "analyst")

    # Executive sees only published reports (zero draft/archived), and cannot create/update/delete
    list_res = client.get(f"/api/v1/reports?company_id={apex.id}", headers=exec_headers)
    assert list_res.status_code == 200
    exec_reports = list_res.json()
    assert len(exec_reports) >= 2
    assert all(r["status"] == "published" for r in exec_reports)

    analyst_list_res = client.get(f"/api/v1/reports?company_id={apex.id}", headers=analyst_headers)
    assert analyst_list_res.status_code == 200
    analyst_reports = analyst_list_res.json()
    assert len(analyst_reports) >= 3
    seeded_draft = next(r for r in analyst_reports if r["status"] == "draft")

    draft_get_res = client.get(f"/api/v1/reports/{seeded_draft['id']}", headers=exec_headers)
    assert draft_get_res.status_code == 403
    assert (
        draft_get_res.json()["detail"]
        == "Draft and archived reports are restricted to analysts and administrators."
    )

    draft_export_md = client.get(
        f"/api/v1/reports/{seeded_draft['id']}/export?format=md",
        headers=exec_headers,
    )
    assert draft_export_md.status_code == 403
    assert (
        draft_export_md.json()["detail"]
        == "Draft and archived reports are restricted to analysts and administrators."
    )

    draft_export_html = client.get(
        f"/api/v1/reports/{seeded_draft['id']}/export?format=html",
        headers=exec_headers,
    )
    assert draft_export_html.status_code == 403
    assert (
        draft_export_html.json()["detail"]
        == "Draft and archived reports are restricted to analysts and administrators."
    )

    exec_create = client.post(
        "/api/v1/reports",
        json={"company_id": apex.id, "auto_generate": True},
        headers=exec_headers,
    )
    assert exec_create.status_code == 403

    # Analyst auto-generates report linked to a live scenario
    auto_res = client.post(
        "/api/v1/reports",
        json={
            "company_id": apex.id,
            "scenario_id": scenario.id,
            "auto_generate": True,
            "status": "draft",
        },
        headers=analyst_headers,
    )
    assert auto_res.status_code == 201, auto_res.text
    created = auto_res.json()
    report_id = created["id"]
    assert created["company_id"] == apex.id
    assert created["scenario_id"] == scenario.id
    assert "Executive KPI Summary" in created["content_markdown"]
    assert scenario.name in created["content_markdown"]

    # Executive cannot read or export the newly created draft until it is published
    assert client.get(f"/api/v1/reports/{report_id}", headers=exec_headers).status_code == 403
    assert (
        client.get(f"/api/v1/reports/{report_id}/export?format=md", headers=exec_headers).status_code
        == 403
    )

    # Analyst updates report with potential XSS payload to verify HTML escaping on export
    upd_res = client.put(
        f"/api/v1/reports/{report_id}",
        json={
            "title": "Board Review <script>alert(1)</script>",
            "executive_summary": "Updated summary with <b>tag</b>.",
            "content_markdown": "# Overview\n\n- KPI check <script>bad()</script>\n",
            "status": "published",
        },
        headers=analyst_headers,
    )
    assert upd_res.status_code == 200, upd_res.text
    assert upd_res.json()["status"] == "published"

    # Executive can export both MD and HTML
    md_res = client.get(f"/api/v1/reports/{report_id}/export?format=md", headers=exec_headers)
    assert md_res.status_code == 200
    assert md_res.headers["content-type"].startswith("text/markdown")
    assert "attachment; filename=" in md_res.headers["content-disposition"]
    assert "# Overview" in md_res.text

    html_res = client.get(f"/api/v1/reports/{report_id}/export?format=html", headers=exec_headers)
    assert html_res.status_code == 200
    assert html_res.headers["content-type"].startswith("text/html")
    assert "@media print" in html_res.text
    assert "<script>alert(1)</script>" not in html_res.text
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html_res.text
    assert "<script>bad()</script>" not in html_res.text

    # Executive cannot delete -> 403
    assert client.delete(f"/api/v1/reports/{report_id}", headers=exec_headers).status_code == 403

    # Analyst deletes report -> 204, subsequent GET -> 404
    del_res = client.delete(f"/api/v1/reports/{report_id}", headers=analyst_headers)
    assert del_res.status_code == 204
    assert client.get(f"/api/v1/reports/{report_id}", headers=analyst_headers).status_code == 404


def test_report_delete_enforces_author_or_admin_ownership(
    client: TestClient,
    db_session: Session,
) -> None:
    apex = _get_company(db_session, "apex-dynamics")
    analyst1_headers = auth_headers(client, "analyst")
    admin_headers = auth_headers(client, "admin")

    # Analyst 1 creates a report
    create_res = client.post(
        "/api/v1/reports",
        json={
            "company_id": apex.id,
            "title": "Analyst 1 Ownership Memo",
            "executive_summary": "Ownership enforcement test summary.",
            "content_markdown": "# Ownership Check\n\n- Author-only delete test.\n",
            "status": "draft",
            "auto_generate": False,
        },
        headers=analyst1_headers,
    )
    assert create_res.status_code == 201, create_res.text
    report_id = create_res.json()["id"]

    # Admin creates a temporary Analyst 2 user
    user_res = client.post(
        "/api/v1/admin/users",
        json={
            "email": "analyst2.ownership@stratos.local",
            "password": "TempAnalyst2026!",
            "full_name": "Temporary Analyst Two",
            "department": "Strategy",
            "role_code": "analyst",
        },
        headers=admin_headers,
    )
    assert user_res.status_code == 201, user_res.text
    analyst2_id = user_res.json()["id"]

    try:
        login_res = client.post(
            "/api/v1/auth/login",
            json={"email": "analyst2.ownership@stratos.local", "password": "TempAnalyst2026!"},
        )
        assert login_res.status_code == 200, login_res.text
        analyst2_headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

        # Analyst 2 must receive 403 Forbidden with exact ownership error message
        forbidden_del = client.delete(f"/api/v1/reports/{report_id}", headers=analyst2_headers)
        assert forbidden_del.status_code == 403
        assert (
            forbidden_del.json()["detail"]
            == "Only the report author or an administrator can delete this report."
        )

        # Report still exists
        assert client.get(f"/api/v1/reports/{report_id}", headers=analyst1_headers).status_code == 200

        # Admin can delete another author's report -> 204
        admin_del = client.delete(f"/api/v1/reports/{report_id}", headers=admin_headers)
        assert admin_del.status_code == 204
        assert client.get(f"/api/v1/reports/{report_id}", headers=admin_headers).status_code == 404
    finally:
        cleanup_res = client.delete(f"/api/v1/admin/users/{analyst2_id}", headers=admin_headers)
        assert cleanup_res.status_code == 204


def test_csv_import_validation_upsert_and_rbac(client: TestClient, db_session: Session) -> None:
    exec_headers = auth_headers(client, "executive")
    analyst_headers = auth_headers(client, "analyst")

    csv_header = (
        "company_slug,period_date,region,product_line,revenue_actual,revenue_plan,"
        "cogs,opex,ebitda,net_profit_actual,net_profit_plan,operating_cash_flow,"
        "sales_volume,market_share_pct\n"
    )
    valid_and_invalid_csv = (
        csv_header
        # Row 2: New future period -> inserted
        + "apex-dynamics,2027-02-01,North America,Enterprise Cloud,14.5,14.0,4.5,4.1,5.9,4.2,4.0,5.1,810,35.2\n"
        # Row 3: Existing seeded period -> updated
        + "apex-dynamics,2026-12-01,North America,Enterprise Cloud,16.2,15.5,5.0,4.5,6.7,4.9,4.6,5.8,900,35.6\n"
        # Row 4: Invalid company_slug & bad numeric -> rejected
        + "unknown-corp,2027-02-01,Europe,Edge Devices,not-a-number,10.0,4.0,2.0,1.0,0.5,0.8,0.6,120,120.0\n"
        # Row 5: Bad date & negative sales_volume -> rejected
        + "apex-dynamics,2027/99/01,APAC,Analytics Suite,8.0,8.2,2.1,2.4,3.5,2.6,2.7,3.1,-10,33.0\n"
    )

    # Executive -> 403 Forbidden
    forbidden = client.post(
        "/api/v1/reports/import-csv",
        files={"file": ("financials.csv", valid_and_invalid_csv.encode("utf-8"), "text/csv")},
        headers=exec_headers,
    )
    assert forbidden.status_code == 403

    # Missing required columns -> 400 Bad Request
    bad_header_csv = "company_slug,period_date,revenue_actual\napex-dynamics,2027-02-01,10.0\n"
    bad_schema_res = client.post(
        "/api/v1/reports/import-csv",
        files={"file": ("bad.csv", bad_header_csv.encode("utf-8"), "text/csv")},
        headers=analyst_headers,
    )
    assert bad_schema_res.status_code == 400
    assert "Missing required CSV columns" in bad_schema_res.json()["detail"]

    # Valid + invalid mixed CSV -> partial success with detailed row errors
    res1 = client.post(
        "/api/v1/reports/import-csv",
        files={"file": ("q1_upload.csv", valid_and_invalid_csv.encode("utf-8"), "text/csv")},
        headers=analyst_headers,
    )
    assert res1.status_code == 200, res1.text
    body1 = res1.json()
    assert body1["inserted"] == 1
    assert body1["updated"] == 1
    assert body1["rejected_rows"] == 2
    assert len(body1["errors"]) == 2
    assert "Row 4:" in body1["errors"][0]
    assert "Row 5:" in body1["errors"][1]

    # Re-uploading the exact same CSV is idempotent -> 0 inserted, 2 updated, 2 rejected
    res2 = client.post(
        "/api/v1/reports/import-csv",
        files={"file": ("q1_upload.csv", valid_and_invalid_csv.encode("utf-8"), "text/csv")},
        headers=analyst_headers,
    )
    assert res2.status_code == 200, res2.text
    body2 = res2.json()
    assert body2["inserted"] == 0
    assert body2["updated"] == 2
    assert body2["rejected_rows"] == 2

    # Audit log records CSV_IMPORT
    csv_logs = db_session.query(AuditLog).filter(AuditLog.action == "CSV_IMPORT").all()
    assert len(csv_logs) == 2


def test_custom_report_validation_scenarios_and_admin_access(
    client: TestClient,
    db_session: Session,
) -> None:
    apex = _get_company(db_session, "apex-dynamics")
    admin_headers = auth_headers(client, "admin")

    # Scenarios helper returns seeded scenarios for the company
    sc_res = client.get(f"/api/v1/reports/scenarios?company_id={apex.id}", headers=admin_headers)
    assert sc_res.status_code == 200
    assert len(sc_res.json()) >= 3

    # Manual create without required fields returns 422
    invalid_res = client.post(
        "/api/v1/reports",
        json={"company_id": apex.id, "auto_generate": False},
        headers=admin_headers,
    )
    assert invalid_res.status_code == 422

    # Admin can create custom report and run anomaly scan across all companies
    custom_res = client.post(
        "/api/v1/reports",
        json={
            "company_id": apex.id,
            "title": "FY2027 Capital Allocation Memo",
            "executive_summary": "Board memo summarizing cloud margin targets.",
            "content_markdown": "# Capital Allocation\n\n- Target EBITDA margin > 32%\n",
            "status": "published",
            "auto_generate": False,
        },
        headers=admin_headers,
    )
    assert custom_res.status_code == 201
    assert custom_res.json()["title"] == "FY2027 Capital Allocation Memo"

    scan_all = client.post("/api/v1/anomalies/scan", json={}, headers=admin_headers)
    assert scan_all.status_code == 200
    assert scan_all.json()["scanned_records"] == 2592

