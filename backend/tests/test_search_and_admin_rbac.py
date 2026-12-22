"""WP-04 tests: Global 4-entity search (DEMO-03) and RBAC Admin Panel CRUD + DB Reset (DEMO-04)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import auth_headers

# --- DEMO-03: Global Multi-Entity Search ---


def test_search_requires_authentication(client: TestClient) -> None:
    assert client.get("/api/v1/search").status_code == 401
    assert client.get("/api/v1/search?q=Apex").status_code == 401


def test_search_browse_mode_and_all_four_entities(client: TestClient) -> None:
    for role in ("executive", "analyst", "admin"):
        headers = auth_headers(client, role)
        res = client.get("/api/v1/search", headers=headers)
        assert res.status_code == 200
        body = res.json()
        assert body["query"] == ""
        assert set(body["counts_by_type"].keys()) == {"companies", "anomalies", "scenarios", "reports"}
        assert body["counts_by_type"]["companies"] == 4
        assert body["counts_by_type"]["anomalies"] >= 6
        assert body["counts_by_type"]["scenarios"] >= 3
        if role == "executive":
            assert body["counts_by_type"]["reports"] == 2
            report_hits = [h for h in body["results"] if h["entity_type"] == "reports"]
            assert len(report_hits) == 2
            assert all(h["badge"] == "published" for h in report_hits)
        else:
            assert body["counts_by_type"]["reports"] >= 3
        assert body["total_hits"] == sum(body["counts_by_type"].values())
        returned_types = {hit["entity_type"] for hit in body["results"]}
        assert returned_types == {"companies", "anomalies", "scenarios", "reports"}


def test_search_query_hits_and_entity_type_filters(client: TestClient) -> None:
    headers = auth_headers(client, "executive")

    # Broad case-insensitive match across all 4 entities
    apex_res = client.get("/api/v1/search", params={"q": "aPeX", "limit": 30}, headers=headers)
    assert apex_res.status_code == 200
    apex = apex_res.json()
    assert apex["counts_by_type"]["companies"] >= 1
    assert apex["counts_by_type"]["anomalies"] >= 1
    assert apex["counts_by_type"]["scenarios"] >= 1
    assert apex["counts_by_type"]["reports"] >= 1
    assert any(
        h["entity_type"] == "companies" and h["route_path"] == f"/dashboard?company_id={h['entity_id']}"
        for h in apex["results"]
    )
    assert any(
        h["entity_type"] == "anomalies"
        and h["route_path"].startswith("/anomalies?company_id=")
        and h["route_path"].endswith(f"&anomaly_id={h['entity_id']}")
        for h in apex["results"]
    )
    assert any(
        h["entity_type"] == "scenarios"
        and h["route_path"].startswith("/scenarios?company_id=")
        and h["route_path"].endswith(f"&scenario_id={h['entity_id']}")
        for h in apex["results"]
    )
    assert any(
        h["entity_type"] == "reports"
        and h["route_path"].startswith("/reports?company_id=")
        and h["route_path"].endswith(f"&report_id={h['entity_id']}")
        for h in apex["results"]
    )

    # Targeted entity matches
    sc_res = client.get("/api/v1/search", params={"q": "Recession"}, headers=headers)
    assert sc_res.status_code == 200
    assert sc_res.json()["counts_by_type"]["scenarios"] >= 1
    assert any(h["entity_type"] == "scenarios" for h in sc_res.json()["results"])

    rep_res = client.get("/api/v1/search", params={"q": "FRED"}, headers=headers)
    assert rep_res.status_code == 200
    assert rep_res.json()["counts_by_type"]["reports"] >= 1
    assert any(h["entity_type"] == "reports" for h in rep_res.json()["results"])

    # Single-type filter
    filtered_res = client.get(
        "/api/v1/search",
        params={"q": "Apex", "types": "companies"},
        headers=headers,
    )
    assert filtered_res.status_code == 200
    filtered = filtered_res.json()
    assert len(filtered["results"]) == 1
    assert all(h["entity_type"] == "companies" for h in filtered["results"])
    assert filtered["total_hits"] == 1

    # Multi-type filter & limit
    multi_res = client.get(
        "/api/v1/search",
        params={"q": "Apex", "types": "anomalies,reports", "limit": 3},
        headers=headers,
    )
    assert multi_res.status_code == 200
    multi = multi_res.json()
    assert len(multi["results"]) == 3
    assert all(h["entity_type"] in {"anomalies", "reports"} for h in multi["results"])

    # Invalid entity type -> 400
    bad_type = client.get("/api/v1/search", params={"q": "Apex", "types": "unknown"}, headers=headers)
    assert bad_type.status_code == 400


def test_search_hides_draft_reports_from_executive_and_shows_to_analyst_admin(client: TestClient) -> None:
    exec_headers = auth_headers(client, "executive")
    exec_res = client.get(
        "/api/v1/search",
        params={"q": "Competitor Landscape"},
        headers=exec_headers,
    )
    assert exec_res.status_code == 200
    exec_body = exec_res.json()
    assert exec_body["counts_by_type"]["reports"] == 0
    assert not any(h["entity_type"] == "reports" for h in exec_body["results"])

    exec_vanguard = client.get(
        "/api/v1/search",
        params={"q": "Vanguard", "types": "reports"},
        headers=exec_headers,
    )
    assert exec_vanguard.status_code == 200
    assert all(h["badge"] == "published" for h in exec_vanguard.json()["results"])

    for role in ("analyst", "admin"):
        role_headers = auth_headers(client, role)
        res = client.get(
            "/api/v1/search",
            params={"q": "Competitor Landscape"},
            headers=role_headers,
        )
        assert res.status_code == 200
        body = res.json()
        assert body["counts_by_type"]["reports"] >= 1
        draft_hits = [h for h in body["results"] if h["entity_type"] == "reports" and h["badge"] == "draft"]
        assert len(draft_hits) >= 1
        assert draft_hits[0]["route_path"].startswith("/reports?company_id=")
        assert draft_hits[0]["route_path"].endswith(f"&report_id={draft_hits[0]['entity_id']}")


# --- DEMO-04: Strict RBAC Enforcement (401 / 403) ---


def test_admin_endpoints_enforce_401_and_403_for_non_admins(client: TestClient) -> None:
    admin_requests: list[tuple[str, str, dict[str, object] | None]] = [
        ("GET", "/api/v1/admin/roles", None),
        ("GET", "/api/v1/admin/users", None),
        (
            "POST",
            "/api/v1/admin/users",
            {
                "email": "blocked@stratos.local",
                "password": "Password123!",
                "full_name": "Blocked User",
                "department": "Ops",
                "role_code": "analyst",
            },
        ),
        ("PATCH", "/api/v1/admin/users/1", {"department": "Blocked"}),
        ("DELETE", "/api/v1/admin/users/1", None),
        ("GET", "/api/v1/admin/companies", None),
        (
            "POST",
            "/api/v1/admin/companies",
            {
                "name": "Blocked Corp",
                "ticker": "BLCK",
                "sector": "Tech",
                "headquarters": "Nowhere",
            },
        ),
        (
            "PUT",
            "/api/v1/admin/companies/1",
            {
                "name": "Blocked Corp",
                "ticker": "BLCK",
                "sector": "Tech",
                "headquarters": "Nowhere",
            },
        ),
        ("DELETE", "/api/v1/admin/companies/2", None),
        ("GET", "/api/v1/admin/macro", None),
        (
            "POST",
            "/api/v1/admin/macro",
            {
                "period_date": "2027-01-01",
                "series_code": "TEST_RATE",
                "indicator_name": "Test Rate",
                "value": 3.5,
                "unit": "%",
                "source": "FRED",
            },
        ),
        ("GET", "/api/v1/admin/thresholds", None),
        ("PUT", "/api/v1/admin/thresholds/1", {"warn_value": -5.0, "critical_value": -10.0}),
        ("GET", "/api/v1/admin/audit-logs", None),
        ("POST", "/api/v1/admin/reset-demo-db", None),
    ]

    # Unauthenticated -> 401 on every endpoint
    for method, path, payload in admin_requests:
        res = client.request(method, path, json=payload)
        assert res.status_code == 401, f"Expected 401 on {method} {path}, got {res.status_code}"

    # Both executive and analyst -> 403 Forbidden on every endpoint
    for role in ("executive", "analyst"):
        headers = auth_headers(client, role)
        for method, path, payload in admin_requests:
            res = client.request(method, path, json=payload, headers=headers)
            assert res.status_code == 403, f"Expected 403 for {role} on {method} {path}, got {res.status_code}"


# --- DEMO-04: Admin CRUD Lifecycles ---


def test_admin_users_crud_and_self_protection(client: TestClient) -> None:
    headers = auth_headers(client, "admin")

    roles_res = client.get("/api/v1/admin/roles", headers=headers)
    assert roles_res.status_code == 200
    assert {r["code"] for r in roles_res.json()} == {"executive", "analyst", "admin"}

    # Create user with .local demo domain
    create_res = client.post(
        "/api/v1/admin/users",
        json={
            "email": "new.analyst@stratos.local",
            "password": "NewUser2026!",
            "full_name": "Amina Nur",
            "department": "Strategy",
            "role_code": "analyst",
            "preferred_locale": "ru",
        },
        headers=headers,
    )
    assert create_res.status_code == 201, create_res.text
    created = create_res.json()
    user_id = created["id"]
    assert created["email"] == "new.analyst@stratos.local"
    assert created["role_code"] == "analyst"

    # Duplicate email -> 409
    dup_res = client.post(
        "/api/v1/admin/users",
        json={
            "email": "new.analyst@stratos.local",
            "password": "NewUser2026!",
            "full_name": "Duplicate",
            "department": "Strategy",
            "role_code": "analyst",
        },
        headers=headers,
    )
    assert dup_res.status_code == 409

    # Created user can authenticate with hashed password
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "new.analyst@stratos.local", "password": "NewUser2026!"},
    )
    assert login_res.status_code == 200

    # Update user
    patch_res = client.patch(
        f"/api/v1/admin/users/{user_id}",
        json={"department": "Corporate Finance", "role_code": "executive", "is_active": False},
        headers=headers,
    )
    assert patch_res.status_code == 200
    patched = patch_res.json()
    assert patched["department"] == "Corporate Finance"
    assert patched["role_code"] == "executive"
    assert patched["is_active"] is False

    # Self-delete and self-demote protection
    users_list = client.get("/api/v1/admin/users", headers=headers).json()
    admin_user = next(u for u in users_list if u["email"] == "admin@stratos.local")
    assert client.delete(f"/api/v1/admin/users/{admin_user['id']}", headers=headers).status_code == 400
    assert (
        client.patch(
            f"/api/v1/admin/users/{admin_user['id']}",
            json={"is_active": False},
            headers=headers,
        ).status_code
        == 400
    )

    # Delete created user
    del_res = client.delete(f"/api/v1/admin/users/{user_id}", headers=headers)
    assert del_res.status_code == 204

    # Verify audit trail captured USER_CREATE, USER_UPDATE, USER_DELETE
    logs = client.get("/api/v1/admin/audit-logs", params={"limit": 20}, headers=headers).json()
    actions = {entry["action"] for entry in logs}
    assert {"USER_CREATE", "USER_UPDATE", "USER_DELETE"}.issubset(actions)


def test_admin_companies_crud(client: TestClient) -> None:
    headers = auth_headers(client, "admin")

    # Create competitor company (auto slug)
    create_res = client.post(
        "/api/v1/admin/companies",
        json={
            "name": "Aether Cloud Systems",
            "ticker": "aeth",
            "sector": "Enterprise Technology",
            "headquarters": "Zurich, Switzerland",
            "is_primary": False,
            "brand_color": "#059669",
        },
        headers=headers,
    )
    assert create_res.status_code == 201, create_res.text
    comp = create_res.json()
    assert comp["slug"] == "aether-cloud-systems"
    assert comp["ticker"] == "AETH"

    # Update company
    put_res = client.put(
        f"/api/v1/admin/companies/{comp['id']}",
        json={
            "slug": "aether-cloud-systems",
            "name": "Aether Cloud AG",
            "ticker": "AETC",
            "sector": "Cloud Infrastructure",
            "headquarters": "Geneva, Switzerland",
            "is_primary": False,
            "brand_color": "#0d9488",
        },
        headers=headers,
    )
    assert put_res.status_code == 200
    assert put_res.json()["name"] == "Aether Cloud AG"
    assert put_res.json()["ticker"] == "AETC"

    # Primary company delete protection
    companies = client.get("/api/v1/admin/companies", headers=headers).json()
    primary = next(c for c in companies if c["is_primary"])
    assert client.delete(f"/api/v1/admin/companies/{primary['id']}", headers=headers).status_code == 400

    # Delete created competitor
    assert client.delete(f"/api/v1/admin/companies/{comp['id']}", headers=headers).status_code == 204

    logs = client.get("/api/v1/admin/audit-logs", params={"action": "COMPANY_CRUD"}, headers=headers).json()
    assert len(logs) >= 3
    assert all(entry["action"] == "COMPANY_CRUD" for entry in logs)


def test_admin_macro_and_thresholds_crud(client: TestClient) -> None:
    headers = auth_headers(client, "admin")

    # Macro CRUD
    create_res = client.post(
        "/api/v1/admin/macro",
        json={
            "period_date": "2027-01-01",
            "series_code": "cpi_yoy",
            "indicator_name": "US CPI Inflation YoY",
            "value": 2.15,
            "unit": "%",
            "source": "FRED",
        },
        headers=headers,
    )
    assert create_res.status_code == 201, create_res.text
    macro = create_res.json()
    assert macro["series_code"] == "CPI_YOY"

    # Duplicate period + series -> 409
    dup_res = client.post(
        "/api/v1/admin/macro",
        json={
            "period_date": "2027-01-01",
            "series_code": "CPI_YOY",
            "indicator_name": "US CPI Inflation YoY",
            "value": 2.20,
            "unit": "%",
            "source": "FRED",
        },
        headers=headers,
    )
    assert dup_res.status_code == 409

    # Filter list by series_code
    list_res = client.get("/api/v1/admin/macro", params={"series_code": "CPI_YOY", "limit": 10}, headers=headers)
    assert list_res.status_code == 200
    assert any(row["id"] == macro["id"] for row in list_res.json())

    # Update macro row
    put_res = client.put(
        f"/api/v1/admin/macro/{macro['id']}",
        json={
            "period_date": "2027-01-01",
            "series_code": "CPI_YOY",
            "indicator_name": "US CPI Inflation YoY (Revised)",
            "value": 2.05,
            "unit": "%",
            "source": "FRED",
        },
        headers=headers,
    )
    assert put_res.status_code == 200
    assert put_res.json()["value"] == 2.05

    # Delete macro row
    assert client.delete(f"/api/v1/admin/macro/{macro['id']}", headers=headers).status_code == 204

    # Alert Thresholds read & update
    thresholds_res = client.get("/api/v1/admin/thresholds", headers=headers)
    assert thresholds_res.status_code == 200
    thresholds = thresholds_res.json()
    assert len(thresholds) == 4

    target = thresholds[0]
    upd_t = client.put(
        f"/api/v1/admin/thresholds/{target['id']}",
        json={"warn_value": -7.5, "critical_value": -14.0},
        headers=headers,
    )
    assert upd_t.status_code == 200
    assert upd_t.json()["warn_value"] == -7.5
    assert upd_t.json()["critical_value"] == -14.0
    assert upd_t.json()["updated_by_email"] == "admin@stratos.local"


def test_admin_reset_demo_db_idempotency_and_audit_log(client: TestClient) -> None:
    headers = auth_headers(client, "admin")

    # Mutate DB with an extra company first
    extra = client.post(
        "/api/v1/admin/companies",
        json={
            "name": "Temp Reset Check LLC",
            "ticker": "TMPX",
            "sector": "Testing",
            "headquarters": "Test City",
        },
        headers=headers,
    )
    assert extra.status_code == 201

    # Trigger 1-click reset twice to verify idempotency and clean baseline
    reset_one = client.post("/api/v1/admin/reset-demo-db", headers=headers)
    assert reset_one.status_code == 200, reset_one.text
    body_one = reset_one.json()
    assert body_one["status"] == "ok"
    assert body_one["counts"]["users"] == 3
    assert body_one["counts"]["companies"] == 4
    assert body_one["counts"]["financial_records"] == 2592
    assert body_one["counts"]["macro_indicators"] == 288
    assert body_one["counts"]["anomalies"] == 6
    assert body_one["counts"]["scenarios"] == 3
    assert body_one["counts"]["reports"] == 3

    # Re-authenticate after reset (same admin account exists deterministically)
    fresh_headers = auth_headers(client, "admin")
    reset_two = client.post("/api/v1/admin/reset-demo-db", headers=fresh_headers)
    assert reset_two.status_code == 200
    assert reset_two.json()["counts"] == body_one["counts"]

    # Confirm DB_RESET entry is recorded in audit_logs and extra company is gone
    logs = client.get("/api/v1/admin/audit-logs", params={"action": "DB_RESET"}, headers=fresh_headers).json()
    assert len(logs) == 1
    assert logs[0]["actor_email"] == "admin@stratos.local"

    companies = client.get("/api/v1/admin/companies", headers=fresh_headers).json()
    assert len(companies) == 4
