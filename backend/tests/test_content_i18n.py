"""Regression tests for Russian content localization across anomalies, advisor, reports, scenarios, and search."""

from __future__ import annotations

import re

from fastapi.testclient import TestClient

from app.services.content_i18n import localize_anomaly_fields
from tests.conftest import auth_headers

CYRILLIC_RE = re.compile(r"[А-Яа-яЁё]")


def test_anomalies_locale_ru_translates_seeded_and_preserves_custom_notes(client: TestClient) -> None:
    headers = auth_headers(client, "executive")

    res_en = client.get("/api/v1/anomalies?locale=en", headers=headers)
    assert res_en.status_code == 200
    items_en = res_en.json()["items"]
    assert any("COGS surged +28%" in item["summary"] for item in items_en)

    res_ru = client.get("/api/v1/anomalies?locale=ru", headers=headers)
    assert res_ru.status_code == 200
    items_ru = res_ru.json()["items"]
    assert len(items_ru) >= 6
    for item in items_ru:
        assert CYRILLIC_RE.search(item["title"]), f"Expected Cyrillic title, got: {item['title']}"
        assert CYRILLIC_RE.search(item["summary"]), f"Expected Cyrillic summary, got: {item['summary']}"
        assert "COGS surged" not in item["summary"]
        # Canonical region/product_line kept for API stability & frontend i18n formatting
        assert item["region"] in {"North America", "Europe", "APAC"}

    # Dynamic scanner templates translate cleanly while custom notes remain untouched
    dyn_title, dyn_summary, dyn_notes = localize_anomaly_fields(
        "Europe Edge Devices Multivariate Risk Outlier",
        "IsolationForest detected a multi-metric deterioration in 2026-08: revenue variance -24.5%, EBITDA margin 8.1%, and cash-flow shift -42.0%.",
        "Custom analyst follow-up note",
        "ru",
    )
    assert CYRILLIC_RE.search(dyn_title)
    assert "Европа" in dyn_title
    assert "-24.5%" in dyn_summary and "8.1%" in dyn_summary
    assert dyn_notes == "Custom analyst follow-up note"


def test_advisor_and_scenarios_locale_ru(client: TestClient) -> None:
    headers = auth_headers(client, "executive")

    sc_res = client.get("/api/v1/scenarios?company_id=1&locale=ru", headers=headers)
    assert sc_res.status_code == 200
    scenarios = sc_res.json()
    assert len(scenarios) >= 3
    for sc in scenarios[:3]:
        assert CYRILLIC_RE.search(sc["name"]), f"Expected Cyrillic scenario name: {sc['name']}"
        assert CYRILLIC_RE.search(sc["description"])

    first_scenario_id = scenarios[0]["id"]
    adv_res = client.get(
        f"/api/v1/advisor/brief?company_id=1&scenario_id={first_scenario_id}&locale=ru",
        headers=headers,
    )
    assert adv_res.status_code == 200
    snap = adv_res.json()["context_snapshot"]
    assert CYRILLIC_RE.search(snap["worst_segment_label"])
    if snap["top_anomaly_title"]:
        assert CYRILLIC_RE.search(snap["top_anomaly_title"])
    if snap["selected_scenario_name"]:
        assert CYRILLIC_RE.search(snap["selected_scenario_name"])


def test_reports_auto_generate_and_list_locale_ru(client: TestClient) -> None:
    headers = auth_headers(client, "analyst")

    list_res = client.get("/api/v1/reports?company_id=1&locale=ru", headers=headers)
    assert list_res.status_code == 200
    seeded_reports = list_res.json()
    assert len(seeded_reports) >= 3
    assert CYRILLIC_RE.search(seeded_reports[0]["title"])
    assert CYRILLIC_RE.search(seeded_reports[0]["executive_summary"])

    gen_res = client.post(
        "/api/v1/reports",
        headers=headers,
        json={
            "company_id": 1,
            "scenario_id": None,
            "status": "draft",
            "auto_generate": True,
            "locale": "ru",
        },
    )
    assert gen_res.status_code == 201, gen_res.text
    created = gen_res.json()
    try:
        assert CYRILLIC_RE.search(created["title"])
        assert CYRILLIC_RE.search(created["executive_summary"])
        assert "Итоговые KPI" in created["content_markdown"] or CYRILLIC_RE.search(
            created["content_markdown"]
        )
        assert "COGS surged" not in created["content_markdown"]
    finally:
        del_res = client.delete(f"/api/v1/reports/{created['id']}", headers=headers)
        assert del_res.status_code == 204


def test_global_search_supports_russian_queries_and_localized_hits(client: TestClient) -> None:
    headers = auth_headers(client, "executive")

    res_eu = client.get("/api/v1/search?q=%D0%95%D0%B2%D1%80%D0%BE%D0%BF%D0%B0&locale=ru", headers=headers)
    assert res_eu.status_code == 200
    body_eu = res_eu.json()
    assert body_eu["counts_by_type"]["anomalies"] >= 1
    anom_hit = next(h for h in body_eu["results"] if h["entity_type"] == "anomalies")
    assert CYRILLIC_RE.search(anom_hit["title"])
    assert CYRILLIC_RE.search(anom_hit["subtitle"])

    res_rec = client.get(
        "/api/v1/search?q=%D1%80%D0%B5%D1%86%D0%B5%D1%81%D1%81%D0%B8%D1%8F&locale=ru",
        headers=headers,
    )
    assert res_rec.status_code == 200
    assert res_rec.json()["counts_by_type"]["scenarios"] >= 1
