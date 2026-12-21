"""Tests for WP-01 Executive KPI Dashboard, Multi-Level Drill-Down & Competitor/FRED Macro APIs."""

from __future__ import annotations

import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.entities import Company, FinancialRecord
from tests.conftest import auth_headers


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/dashboard/companies",
        "/api/v1/dashboard/summary",
        "/api/v1/dashboard/drilldown",
        "/api/v1/competitors/comparison",
        "/api/v1/competitors/macro-overlay",
    ],
)
def test_wp01_endpoints_require_authentication(client: TestClient, path: str) -> None:
    res = client.get(path)
    assert res.status_code == 401


@pytest.mark.parametrize("role", ["executive", "analyst", "admin"])
def test_all_authenticated_roles_can_access_dashboard_and_competitors(
    client: TestClient, role: str
) -> None:
    headers = auth_headers(client, role)
    assert client.get("/api/v1/dashboard/companies", headers=headers).status_code == 200
    assert client.get("/api/v1/dashboard/summary", headers=headers).status_code == 200
    assert client.get("/api/v1/dashboard/drilldown", headers=headers).status_code == 200
    assert client.get("/api/v1/competitors/comparison", headers=headers).status_code == 200
    assert client.get("/api/v1/competitors/macro-overlay", headers=headers).status_code == 200


def test_dashboard_companies_returns_four_with_primary_first(client: TestClient) -> None:
    headers = auth_headers(client, "executive")
    res = client.get("/api/v1/dashboard/companies", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert len(data) == 4
    assert data[0]["slug"] == "apex-dynamics"
    assert data[0]["is_primary"] is True
    assert all(
        {"id", "slug", "name", "ticker", "sector", "headquarters", "is_primary", "brand_color"} <= set(c)
        for c in data
    )


def test_dashboard_summary_kpi_math_yoy_mom_and_plan_vs_actual(
    client: TestClient, db_session: Session
) -> None:
    headers = auth_headers(client, "executive")
    apex = db_session.query(Company).filter(Company.slug == "apex-dynamics").one()

    res = client.get(
        "/api/v1/dashboard/summary",
        params={"company_id": apex.id, "year": 2026},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()

    assert body["company"]["slug"] == "apex-dynamics"
    assert body["year"] == 2026
    assert body["available_years"] == [2021, 2022, 2023, 2024, 2025, 2026]

    kpis = {card["key"]: card for card in body["kpis"]}
    assert list(kpis.keys()) == [
        "revenue",
        "net_profit",
        "ebitda_margin",
        "operating_cash_flow",
        "sales_volume",
        "market_share_pct",
    ]

    # Independently verify Revenue KPI math directly from PostgreSQL records
    recs_2026 = (
        db_session.query(FinancialRecord)
        .filter(FinancialRecord.company_id == apex.id)
        .all()
    )
    rev_2026 = sum(r.revenue_actual for r in recs_2026 if r.period_date.year == 2026)
    rev_plan_2026 = sum(r.revenue_plan for r in recs_2026 if r.period_date.year == 2026)
    rev_2025 = sum(r.revenue_actual for r in recs_2026 if r.period_date.year == 2025)
    rev_dec_2026 = sum(
        r.revenue_actual for r in recs_2026 if r.period_date.year == 2026 and r.period_date.month == 12
    )
    rev_nov_2026 = sum(
        r.revenue_actual for r in recs_2026 if r.period_date.year == 2026 and r.period_date.month == 11
    )

    expected_yoy = round(((rev_2026 - rev_2025) / abs(rev_2025)) * 100.0, 2)
    expected_mom = round(((rev_dec_2026 - rev_nov_2026) / abs(rev_nov_2026)) * 100.0, 2)
    expected_plan_var = round(((rev_2026 - rev_plan_2026) / abs(rev_plan_2026)) * 100.0, 2)

    rev_kpi = kpis["revenue"]
    assert rev_kpi["value"] == pytest.approx(round(rev_2026, 2), abs=0.02)
    assert rev_kpi["previous_value"] == pytest.approx(round(rev_2025, 2), abs=0.02)
    assert rev_kpi["yoy_delta_pct"] == pytest.approx(expected_yoy, abs=0.02)
    assert rev_kpi["mom_delta_pct"] == pytest.approx(expected_mom, abs=0.02)
    assert rev_kpi["plan_value"] == pytest.approx(round(rev_plan_2026, 2), abs=0.02)
    assert rev_kpi["plan_variance_pct"] == pytest.approx(expected_plan_var, abs=0.02)
    assert rev_kpi["unit"] == "usd_m"

    # EBITDA Margin should be weighted (total EBITDA / total revenue * 100)
    ebitda_2026 = sum(r.ebitda for r in recs_2026 if r.period_date.year == 2026)
    expected_margin = round((ebitda_2026 / rev_2026) * 100.0, 2)
    assert kpis["ebitda_margin"]["value"] == pytest.approx(expected_margin, abs=0.02)
    assert kpis["ebitda_margin"]["unit"] == "pct"

    # Plan vs Actual monthly series
    pva = body["plan_vs_actual"]
    assert len(pva) == 12
    assert pva[0]["period"] == "2026-01"
    assert pva[-1]["period"] == "2026-12"
    assert all(p["status"] in {"on_track", "watch", "critical"} for p in pva)
    assert sum(p["revenue_actual"] for p in pva) == pytest.approx(rev_2026, abs=0.15)


def test_dashboard_summary_earliest_year_and_404(client: TestClient) -> None:
    headers = auth_headers(client, "analyst")
    res_2021 = client.get("/api/v1/dashboard/summary", params={"year": 2021}, headers=headers)
    assert res_2021.status_code == 200
    kpis_2021 = res_2021.json()["kpis"]
    assert all(card["yoy_delta_pct"] is None for card in kpis_2021)
    assert all(card["mom_delta_pct"] is not None for card in kpis_2021)

    res_missing = client.get("/api/v1/dashboard/summary", params={"company_id": 99999}, headers=headers)
    assert res_missing.status_code == 404


def test_dashboard_drilldown_year_quarter_month_and_segment_filters(
    client: TestClient, db_session: Session
) -> None:
    headers = auth_headers(client, "executive")
    apex = db_session.query(Company).filter(Company.slug == "apex-dynamics").one()

    # Level 1: Year granularity across all years
    res_yr = client.get(
        "/api/v1/dashboard/drilldown",
        params={"company_id": apex.id, "granularity": "year"},
        headers=headers,
    )
    assert res_yr.status_code == 200
    yr_body = res_yr.json()
    assert [p["period"] for p in yr_body["series"]] == ["2021", "2022", "2023", "2024", "2025", "2026"]
    assert set(yr_body["available_regions"]) == {"North America", "Europe", "APAC"}
    assert set(yr_body["available_product_lines"]) == {
        "Enterprise Cloud",
        "Analytics Suite",
        "Edge Devices",
    }
    region_shares = sum(seg["share_of_revenue_pct"] for seg in yr_body["breakdown_by_region"])
    product_shares = sum(seg["share_of_revenue_pct"] for seg in yr_body["breakdown_by_product"])
    assert region_shares == pytest.approx(100.0, abs=0.1)
    assert product_shares == pytest.approx(100.0, abs=0.1)

    # Level 2: Quarter granularity for 2026
    res_q = client.get(
        "/api/v1/dashboard/drilldown",
        params={"company_id": apex.id, "granularity": "quarter", "year": 2026},
        headers=headers,
    )
    assert res_q.status_code == 200
    q_body = res_q.json()
    assert [p["period"] for p in q_body["series"]] == ["2026-Q1", "2026-Q2", "2026-Q3", "2026-Q4"]

    # Level 3: Month granularity filtered to 2026 Q3, Europe, Edge Devices (contains seeded Aug 2026 shock)
    res_m = client.get(
        "/api/v1/dashboard/drilldown",
        params={
            "company_id": apex.id,
            "granularity": "month",
            "year": 2026,
            "quarter": 3,
            "region": "Europe",
            "product_line": "Edge Devices",
        },
        headers=headers,
    )
    assert res_m.status_code == 200
    m_body = res_m.json()
    assert [p["period"] for p in m_body["series"]] == ["2026-07", "2026-08", "2026-09"]
    assert len(m_body["breakdown_by_region"]) == 1
    assert m_body["breakdown_by_region"][0]["name"] == "Europe"
    assert len(m_body["breakdown_by_product"]) == 1
    assert m_body["breakdown_by_product"][0]["name"] == "Edge Devices"

    aug_point = next(p for p in m_body["series"] if p["period"] == "2026-08")
    assert aug_point["status"] == "critical"
    assert aug_point["variance_pct"] < -15.0


@pytest.mark.parametrize("metric", ["revenue", "ebitda_margin", "market_share_pct"])
def test_competitor_comparison_four_companies_over_six_years(
    client: TestClient, metric: str
) -> None:
    headers = auth_headers(client, "executive")
    res = client.get(
        "/api/v1/competitors/comparison",
        params={"start_year": 2021, "end_year": 2026, "metric": metric},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()

    assert body["metric"] == metric
    assert body["unit"] == ("usd_m" if metric == "revenue" else "pct")
    assert len(body["companies"]) == 4
    assert len(body["timeline"]) == 72
    assert body["timeline"][0]["period"] == "2021-01"
    assert body["timeline"][-1]["period"] == "2026-12"

    expected_slugs = {"apex-dynamics", "vanguard-tech", "horizon-systems", "nordic-pulse"}
    assert set(body["timeline"][0]["values"].keys()) == expected_slugs

    rankings = body["latest_rankings"]
    assert len(rankings) == 4
    assert [r["rank"] for r in rankings] == [1, 2, 3, 4]
    ranking_vals = [r["latest_value"] for r in rankings]
    assert ranking_vals == sorted(ranking_vals, reverse=True)
    assert all(r["yoy_delta_pct"] is not None for r in rankings)


def test_competitor_comparison_subrange_and_invalid_years(client: TestClient) -> None:
    headers = auth_headers(client, "analyst")
    res = client.get(
        "/api/v1/competitors/comparison",
        params={"start_year": 2024, "end_year": 2026, "metric": "revenue"},
        headers=headers,
    )
    assert res.status_code == 200
    assert len(res.json()["timeline"]) == 36

    bad = client.get(
        "/api/v1/competitors/comparison",
        params={"start_year": 2026, "end_year": 2022, "metric": "revenue"},
        headers=headers,
    )
    assert bad.status_code == 422


@pytest.mark.parametrize("series_code", ["CPI_YOY", "FED_FUNDS", "GDP_GROWTH", "INDPRO"])
@pytest.mark.parametrize("company_metric", ["revenue", "net_profit", "market_share_pct"])
def test_macro_overlay_alignment_and_pearson_correlation(
    client: TestClient, series_code: str, company_metric: str
) -> None:
    headers = auth_headers(client, "executive")
    res = client.get(
        "/api/v1/competitors/macro-overlay",
        params={"series_code": series_code, "company_metric": company_metric},
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()

    assert body["series_code"] == series_code
    assert body["company_metric"] == company_metric
    assert body["source"] == "FRED"
    assert len(body["available_series"]) == 4
    assert len(body["points"]) == 72
    assert body["points"][0]["period"] == "2021-01"
    assert body["points"][-1]["period"] == "2026-12"

    comp_vals = [p["company_value"] for p in body["points"]]
    macro_vals = [p["macro_value"] for p in body["points"]]
    expected_r = round(float(np.corrcoef(comp_vals, macro_vals)[0, 1]), 4)
    assert body["pearson_correlation"] == pytest.approx(expected_r, abs=0.0002)
    assert -1.0 <= body["pearson_correlation"] <= 1.0
    assert body["correlation_strength"] in {
        "strong_positive",
        "moderate_positive",
        "weak",
        "moderate_negative",
        "strong_negative",
    }


def test_macro_overlay_unknown_company_returns_404(client: TestClient) -> None:
    headers = auth_headers(client, "executive")
    res = client.get(
        "/api/v1/competitors/macro-overlay",
        params={"company_id": 99999, "series_code": "CPI_YOY", "company_metric": "revenue"},
        headers=headers,
    )
    assert res.status_code == 404
