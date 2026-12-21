"""Tests for full Admin AlertThresholds CRUD, RBAC enforcement, and audit logging."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_threshold_create_and_delete_enforce_401_and_403(client: TestClient) -> None:
    payload = {
        "company_id": None,
        "metric_key": "rbac_blocked_metric",
        "warn_value": 10.0,
        "critical_value": 20.0,
    }

    # Unauthenticated -> 401
    assert client.post("/api/v1/admin/thresholds", json=payload).status_code == 401
    assert client.delete("/api/v1/admin/thresholds/1").status_code == 401

    # Non-admin roles -> 403
    for role in ("executive", "analyst"):
        headers = auth_headers(client, role)
        post_res = client.post("/api/v1/admin/thresholds", json=payload, headers=headers)
        assert post_res.status_code == 403, f"Expected 403 for {role} POST, got {post_res.status_code}"
        del_res = client.delete("/api/v1/admin/thresholds/1", headers=headers)
        assert del_res.status_code == 403, f"Expected 403 for {role} DELETE, got {del_res.status_code}"


def test_admin_thresholds_full_crud_lifecycle_and_audit(client: TestClient) -> None:
    headers = auth_headers(client, "admin")
    created_ids: list[int] = []

    try:
        companies = client.get("/api/v1/admin/companies", headers=headers).json()
        assert len(companies) >= 2
        target_company = next(c for c in companies if not c["is_primary"])
        target_company_id = target_company["id"]
        target_company_name = target_company["name"]

        # Invalid metric_key format -> 422
        invalid_key_res = client.post(
            "/api/v1/admin/thresholds",
            json={
                "company_id": None,
                "metric_key": "Invalid-Key!",
                "warn_value": 15.0,
                "critical_value": 25.0,
            },
            headers=headers,
        )
        assert invalid_key_res.status_code == 422

        # Invalid company_id -> 404 with exact error contract
        missing_company_res = client.post(
            "/api/v1/admin/thresholds",
            json={
                "company_id": 999999,
                "metric_key": "opex_ratio_max_pct",
                "warn_value": 30.0,
                "critical_value": 40.0,
            },
            headers=headers,
        )
        assert missing_company_res.status_code == 404
        assert missing_company_res.json()["detail"] == "Company not found."

        # 1. Create global custom threshold -> 201
        global_create = client.post(
            "/api/v1/admin/thresholds",
            json={
                "company_id": None,
                "metric_key": "opex_ratio_max_pct",
                "warn_value": 32.5,
                "critical_value": 42.0,
            },
            headers=headers,
        )
        assert global_create.status_code == 201, global_create.text
        global_row = global_create.json()
        created_ids.append(global_row["id"])
        assert global_row["company_id"] is None
        assert global_row["company_name"] is None
        assert global_row["metric_key"] == "opex_ratio_max_pct"
        assert global_row["warn_value"] == 32.5
        assert global_row["critical_value"] == 42.0
        assert global_row["updated_by_email"] == "admin@stratos.local"

        # 2. Duplicate global threshold (NULL company_id uniqueness check!) -> 409
        global_dup = client.post(
            "/api/v1/admin/thresholds",
            json={
                "company_id": None,
                "metric_key": "opex_ratio_max_pct",
                "warn_value": 35.0,
                "critical_value": 45.0,
            },
            headers=headers,
        )
        assert global_dup.status_code == 409
        assert global_dup.json()["detail"] == "Alert threshold for metric 'opex_ratio_max_pct' already exists."

        # 3. Create company-scoped override for existing metric -> 201
        company_create = client.post(
            "/api/v1/admin/thresholds",
            json={
                "company_id": target_company_id,
                "metric_key": "ebitda_margin_min_pct",
                "warn_value": 18.0,
                "critical_value": 12.0,
            },
            headers=headers,
        )
        assert company_create.status_code == 201, company_create.text
        company_row = company_create.json()
        created_ids.append(company_row["id"])
        assert company_row["company_id"] == target_company_id
        assert company_row["company_name"] == target_company_name
        assert company_row["metric_key"] == "ebitda_margin_min_pct"
        assert company_row["warn_value"] == 18.0
        assert company_row["critical_value"] == 12.0

        # 4. Duplicate company-scoped threshold -> 409
        company_dup = client.post(
            "/api/v1/admin/thresholds",
            json={
                "company_id": target_company_id,
                "metric_key": "ebitda_margin_min_pct",
                "warn_value": 19.0,
                "critical_value": 13.0,
            },
            headers=headers,
        )
        assert company_dup.status_code == 409
        assert (
            company_dup.json()["detail"]
            == "Alert threshold for metric 'ebitda_margin_min_pct' already exists."
        )

        # 5. Update the created company-scoped threshold -> 200
        update_res = client.put(
            f"/api/v1/admin/thresholds/{company_row['id']}",
            json={"warn_value": 16.5, "critical_value": 10.5},
            headers=headers,
        )
        assert update_res.status_code == 200, update_res.text
        updated = update_res.json()
        assert updated["warn_value"] == 16.5
        assert updated["critical_value"] == 10.5
        assert updated["company_name"] == target_company_name

        # 6. Delete the company-scoped threshold -> 204
        delete_res = client.delete(f"/api/v1/admin/thresholds/{company_row['id']}", headers=headers)
        assert delete_res.status_code == 204
        created_ids.remove(company_row["id"])

        # 7. Delete again -> 404 with exact error contract
        delete_again = client.delete(f"/api/v1/admin/thresholds/{company_row['id']}", headers=headers)
        assert delete_again.status_code == 404
        assert delete_again.json()["detail"] == "Alert threshold not found."

        # 8. Delete the global custom threshold -> 204
        delete_global = client.delete(f"/api/v1/admin/thresholds/{global_row['id']}", headers=headers)
        assert delete_global.status_code == 204
        created_ids.remove(global_row["id"])

        # 9. Verify THRESHOLD_CREATE and THRESHOLD_DELETE audit log entries
        create_logs = client.get(
            "/api/v1/admin/audit-logs",
            params={"action": "THRESHOLD_CREATE", "limit": 20},
            headers=headers,
        ).json()
        assert len(create_logs) >= 2
        assert any(
            entry["entity_type"] == "alert_threshold"
            and entry["entity_id"] == str(global_row["id"])
            and entry["details"].get("metric_key") == "opex_ratio_max_pct"
            for entry in create_logs
        )
        assert any(
            entry["entity_type"] == "alert_threshold"
            and entry["entity_id"] == str(company_row["id"])
            and entry["details"].get("company_id") == target_company_id
            for entry in create_logs
        )

        delete_logs = client.get(
            "/api/v1/admin/audit-logs",
            params={"action": "THRESHOLD_DELETE", "limit": 20},
            headers=headers,
        ).json()
        assert len(delete_logs) >= 2
        assert any(
            entry["entity_type"] == "alert_threshold"
            and entry["entity_id"] == str(company_row["id"])
            for entry in delete_logs
        )
        assert any(
            entry["entity_type"] == "alert_threshold"
            and entry["entity_id"] == str(global_row["id"])
            for entry in delete_logs
        )
    finally:
        for tid in list(created_ids):
            client.delete(f"/api/v1/admin/thresholds/{tid}", headers=headers)
