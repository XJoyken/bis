"""WP-03 tests: ML Forecasting Engine, What-If Scenario Simulator, and Executive Decision Advisor."""

from __future__ import annotations

import math

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.entities import AuditLog, Company
from tests.conftest import auth_headers


def _primary_company_id(db_session: Session) -> int:
    comp = db_session.query(Company).filter(Company.is_primary.is_(True)).first()
    assert comp is not None
    return comp.id


def test_ml_forecast_both_models_accuracy_and_persistence(
    client: TestClient,
    db_session: Session,
) -> None:
    headers = auth_headers(client, "executive")
    company_id = _primary_company_id(db_session)

    for model_name in ("HistGradientBoostingRegressor", "Ridge"):
        res = client.post(
            "/api/v1/forecasts/run",
            headers=headers,
            json={
                "company_id": company_id,
                "target_metric": "revenue",
                "model_name": model_name,
                "horizon_months": 6,
            },
        )
        assert res.status_code == 200, res.text
        data = res.json()

        assert data["company_id"] == company_id
        assert data["target_metric"] == "revenue"
        assert data["model_name"] == model_name
        assert data["horizon_months"] == 6

        metrics = data["metrics"]
        assert math.isfinite(metrics["mape"]) and 0.0 <= metrics["mape"] < 30.0
        assert math.isfinite(metrics["mae"]) and metrics["mae"] >= 0.0
        assert math.isfinite(metrics["r2"]) and metrics["r2"] > -2.0

        assert len(data["feature_importances"]) >= 5
        imp_sum = sum(item["importance"] for item in data["feature_importances"])
        assert 0.5 <= imp_sum <= 1.05

        assert len(data["historical_points"]) == 72
        backtest_pts = [p for p in data["historical_points"] if p["backtest_pred"] is not None]
        assert len(backtest_pts) == 12

        assert len(data["forecast_points"]) == 6
        for pt in data["forecast_points"]:
            assert pt["lower_ci"] <= pt["point_pred"] <= pt["upper_ci"]

    # Latest runs endpoint returns persisted forecasts
    latest_res = client.get(
        f"/api/v1/forecasts/latest?company_id={company_id}&target_metric=revenue",
        headers=headers,
    )
    assert latest_res.status_code == 200, latest_res.text
    runs = latest_res.json()
    assert len(runs) >= 2
    assert {r["model_name"] for r in runs[:2]} == {"HistGradientBoostingRegressor", "Ridge"}

    # Verify audit log entry
    audit_count = (
        db_session.query(AuditLog).filter(AuditLog.action == "FORECAST_RUN").count()
    )
    assert audit_count >= 2


def test_ml_forecast_all_target_metrics(client: TestClient, db_session: Session) -> None:
    headers = auth_headers(client, "analyst")
    company_id = _primary_company_id(db_session)

    for metric in ("net_profit", "operating_cash_flow", "sales_volume", "market_share_pct"):
        res = client.post(
            "/api/v1/forecasts/run",
            headers=headers,
            json={
                "company_id": company_id,
                "target_metric": metric,
                "model_name": "Ridge",
                "horizon_months": 3,
            },
        )
        assert res.status_code == 200, f"{metric}: {res.text}"
        body = res.json()
        assert len(body["forecast_points"]) == 3
        for pt in body["forecast_points"]:
            assert pt["lower_ci"] <= pt["point_pred"] <= pt["upper_ci"]


def test_scenario_simulator_directional_sensitivity_and_crud_rbac(
    client: TestClient,
    db_session: Session,
) -> None:
    exec_headers = auth_headers(client, "executive")
    analyst_headers = auth_headers(client, "analyst")
    admin_headers = auth_headers(client, "admin")
    company_id = _primary_company_id(db_session)

    # 1. Zero-lever baseline identity
    base_res = client.post(
        "/api/v1/scenarios/simulate",
        headers=exec_headers,
        json={"company_id": company_id, "horizon_months": 12},
    )
    assert base_res.status_code == 200, base_res.text
    base = base_res.json()
    assert base["baseline_totals"] == base["projected_totals"]
    assert len(base["monthly_comparison"]) == 12
    assert base["breakeven_risk_level"] == "low"

    # 2. Upside pricing + cost efficiency boosts net profit
    upside_res = client.post(
        "/api/v1/scenarios/simulate",
        headers=exec_headers,
        json={
            "company_id": company_id,
            "horizon_months": 12,
            "price_change_pct": 4.0,
            "cost_efficiency_pct": 6.0,
        },
    )
    assert upside_res.status_code == 200, upside_res.text
    upside = upside_res.json()
    assert upside["projected_totals"]["net_profit"] > upside["baseline_totals"]["net_profit"]
    assert upside["delta_pct"]["net_profit"] > 0.0

    # 3. Severe macro rate + competitor shock cuts profit and elevates risk
    stress_res = client.post(
        "/api/v1/scenarios/simulate",
        headers=exec_headers,
        json={
            "company_id": company_id,
            "horizon_months": 12,
            "price_change_pct": -4.0,
            "rate_shock_bps": 250.0,
            "inflation_shock_pct": 4.5,
            "competitor_aggression_pct": 14.0,
        },
    )
    assert stress_res.status_code == 200, stress_res.text
    stress = stress_res.json()
    assert stress["projected_totals"]["net_profit"] < stress["baseline_totals"]["net_profit"]
    assert stress["breakeven_risk_level"] in ("elevated", "critical")

    # 4. Save scenario as executive, verify analyst cannot delete it (403), then admin/owner can
    create_res = client.post(
        "/api/v1/scenarios",
        headers=exec_headers,
        json={
            "company_id": company_id,
            "name": "WP-03 Test Margin Plan",
            "description": "Pricing + OPEX optimization test scenario",
            "horizon_months": 12,
            "price_change_pct": 3.0,
            "cost_efficiency_pct": 5.0,
        },
    )
    assert create_res.status_code == 201, create_res.text
    created = create_res.json()
    scenario_id = created["id"]

    list_res = client.get(f"/api/v1/scenarios?company_id={company_id}", headers=exec_headers)
    assert list_res.status_code == 200
    assert any(item["id"] == scenario_id for item in list_res.json())

    # Non-owner non-admin delete -> 403
    forbid_res = client.delete(f"/api/v1/scenarios/{scenario_id}", headers=analyst_headers)
    assert forbid_res.status_code == 403

    # Admin can delete another user's scenario -> 204
    del_res = client.delete(f"/api/v1/scenarios/{scenario_id}", headers=admin_headers)
    assert del_res.status_code == 204

    # Verify deletion
    after_list = client.get(f"/api/v1/scenarios?company_id={company_id}", headers=exec_headers).json()
    assert all(item["id"] != scenario_id for item in after_list)


def test_decision_advisor_offline_brief_and_ask_en_and_ru(
    client: TestClient,
    db_session: Session,
) -> None:
    headers = auth_headers(client, "executive")
    company_id = _primary_company_id(db_session)

    scenarios = client.get(f"/api/v1/scenarios?company_id={company_id}", headers=headers).json()
    assert len(scenarios) >= 1
    scenario_id = scenarios[0]["id"]

    # English Executive Brief with scenario grounding
    brief_en = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&scenario_id={scenario_id}&locale=en",
        headers=headers,
    )
    assert brief_en.status_code == 200, brief_en.text
    en_data = brief_en.json()
    assert en_data["mode"] == "offline_analytical_engine"
    assert en_data["locale"] == "en"
    assert len(en_data["recommendations"]) >= 3
    assert len(en_data["follow_up_prompts"]) >= 3
    assert "$" in en_data["executive_summary"]
    assert en_data["context_snapshot"]["selected_scenario_name"] == scenarios[0]["name"]
    for rec in en_data["recommendations"]:
        assert rec["action"]
        assert rec["rationale"]
        assert len(rec["cited_metrics"]) >= 2
        assert rec["risk_level"] in ("low", "moderate", "high", "critical")

    # Russian Interactive Ask grounded in live PostgreSQL numbers
    ask_ru = client.post(
        "/api/v1/advisor/ask",
        headers=headers,
        json={
            "company_id": company_id,
            "question": "Как снизить риски падения маржи и закрыть открытые аномалии?",
            "scenario_id": scenario_id,
            "locale": "ru",
        },
    )
    assert ask_ru.status_code == 200, ask_ru.text
    ru_data = ask_ru.json()
    assert ru_data["mode"] == "offline_analytical_engine"
    assert ru_data["locale"] == "ru"
    assert any(ord(ch) > 1000 for ch in ru_data["executive_summary"])
    assert len(ru_data["recommendations"]) >= 3
    assert any(ord(ch) > 1000 for ch in ru_data["recommendations"][0]["title"])
    assert any(ord(ch) > 1000 for ch in ru_data["follow_up_prompts"][0])


def test_decision_advisor_graceful_fallback_on_llm_error(
    client: TestClient,
    db_session: Session,
    monkeypatch,
) -> None:
    from app.core.config import settings

    headers = auth_headers(client, "executive")
    company_id = _primary_company_id(db_session)

    monkeypatch.setattr(settings, "advisor_online_enabled", True)
    monkeypatch.setattr(settings, "llm_api_key", "test-key")
    monkeypatch.setattr(settings, "llm_base_url", "http://127.0.0.1:9")
    monkeypatch.setattr(settings, "llm_timeout_seconds", 0.2)

    res = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&locale=en",
        headers=headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["mode"] == "offline_analytical_engine"
    assert body["model_used"] is None
    assert len(body["recommendations"]) >= 3


def test_decision_advisor_model_fallback_chain(
    client: TestClient,
    db_session: Session,
    monkeypatch,
) -> None:
    import json

    import httpx

    from app.core.config import settings

    headers = auth_headers(client, "executive")
    company_id = _primary_company_id(db_session)

    monkeypatch.setattr(settings, "advisor_online_enabled", True)
    monkeypatch.setattr(settings, "llm_api_key", "test-key")
    monkeypatch.setattr(settings, "llm_base_url", "https://advisor.example.invalid/v1")
    monkeypatch.setattr(settings, "llm_model", "model-primary")
    monkeypatch.setattr(settings, "llm_fallback_models", "model-secondary, model-tertiary, model-primary")
    monkeypatch.setattr(settings, "llm_timeout_seconds", 1.0)

    valid_json = json.dumps(
        {
            "executive_summary": "Grounded test summary from external endpoint.",
            "recommendations": [
                {
                    "title": "Action One",
                    "action": "Focus on lagging segment.",
                    "rationale": "Margin compression observed.",
                    "cited_metrics": ["EBITDA: 25%", "Revenue: $900M"],
                    "risk_level": "high",
                    "expected_impact": "+150 bps margin",
                },
                {
                    "title": "Action Two",
                    "action": "Defend market share.",
                    "rationale": "Peer pricing pressure.",
                    "cited_metrics": ["Share: 34%", "Gap: +1pp"],
                    "risk_level": "moderate",
                    "expected_impact": "+0.5pp share",
                },
            ],
            "follow_up_prompts": ["Next step?"],
        }
    )

    def _run_case(status_map: dict[str, int], *, fenced: bool = False):
        called_models: list[str] = []

        class FakeClient:
            def __init__(self, timeout: float) -> None:
                self.timeout = timeout

            def __enter__(self) -> FakeClient:
                return self

            def __exit__(self, *_args: object) -> bool:
                return False

            def post(self, _url: str, headers: dict[str, str], json: dict[str, object]) -> httpx.Response:
                model_name = str(json["model"])
                called_models.append(model_name)
                code = status_map[model_name]
                if code == 200:
                    content = f"```json\n{valid_json}\n```" if fenced else valid_json
                    return httpx.Response(
                        200,
                        json={"choices": [{"message": {"content": content}}]},
                    )
                return httpx.Response(code, json={"error": {"message": f"http {code}"}})

        monkeypatch.setattr(httpx, "Client", FakeClient)
        res = client.get(
            f"/api/v1/advisor/brief?company_id={company_id}&locale=en&refresh=true",
            headers=headers,
        )
        assert res.status_code == 200, res.text
        return res.json(), called_models

    # 1. Primary succeeds -> only primary called
    body, calls = _run_case({"model-primary": 200})
    assert calls == ["model-primary"]
    assert body["mode"] == "llm"
    assert body["model_used"] == "model-primary"

    # 2. Primary quota exhausted (429) -> falls back to secondary
    body, calls = _run_case({"model-primary": 429, "model-secondary": 200})
    assert calls == ["model-primary", "model-secondary"]
    assert body["mode"] == "llm"
    assert body["model_used"] == "model-secondary"

    # 3. Primary + secondary exhausted -> falls back to tertiary (and strips code fences)
    body, calls = _run_case(
        {"model-primary": 429, "model-secondary": 503, "model-tertiary": 200},
        fenced=True,
    )
    assert calls == ["model-primary", "model-secondary", "model-tertiary"]
    assert body["mode"] == "llm"
    assert body["model_used"] == "model-tertiary"
    assert body["executive_summary"] == "Grounded test summary from external endpoint."

    # 4. All three fail -> offline analytical engine (deduplicated model chain)
    body, calls = _run_case({"model-primary": 429, "model-secondary": 429, "model-tertiary": 429})
    assert calls == ["model-primary", "model-secondary", "model-tertiary"]
    assert body["mode"] == "offline_analytical_engine"
    assert body["model_used"] is None

    # 5. Auth failure (401) -> fails fast offline without calling fallbacks
    body, calls = _run_case({"model-primary": 401})
    assert calls == ["model-primary"]
    assert body["mode"] == "offline_analytical_engine"
    assert body["model_used"] is None


def test_decision_advisor_runtime_mode_toggle_and_cache(
    client: TestClient,
    db_session: Session,
    monkeypatch,
) -> None:
    import json

    import httpx

    from app.cli.advisor_mode import main as advisor_mode_cli
    from app.core.config import settings
    from app.core.runtime_flags import get_advisor_mode_state

    headers = auth_headers(client, "executive")
    company_id = _primary_company_id(db_session)

    # Configure external LLM credentials, but default runtime mode must be OFFLINE
    monkeypatch.setattr(settings, "llm_api_key", "test-key")
    monkeypatch.setattr(settings, "llm_base_url", "https://advisor.example.invalid/v1")
    monkeypatch.setattr(settings, "llm_model", "model-primary")

    call_count = 0

    class CountingClient:
        def __init__(self, timeout: float) -> None:
            self.timeout = timeout

        def __enter__(self) -> CountingClient:
            return self

        def __exit__(self, *_args: object) -> bool:
            return False

        def post(self, _url: str, headers: dict[str, str], json: dict[str, object]) -> httpx.Response:
            nonlocal call_count
            call_count += 1
            payload = {
                "executive_summary": f"Online summary #{call_count}",
                "recommendations": [
                    {
                        "title": "Action One",
                        "action": "Do one.",
                        "rationale": "Grounded one.",
                        "cited_metrics": ["EBITDA: 25%"],
                        "risk_level": "moderate",
                        "expected_impact": "+100 bps",
                    },
                    {
                        "title": "Action Two",
                        "action": "Do two.",
                        "rationale": "Grounded two.",
                        "cited_metrics": ["Revenue: $900M"],
                        "risk_level": "low",
                        "expected_impact": "+2% rev",
                    },
                ],
                "follow_up_prompts": ["Follow up?"],
            }
            return httpx.Response(
                200,
                json={"choices": [{"message": {"content": json_lib.dumps(payload)}}]},
            )

    json_lib = json
    monkeypatch.setattr(httpx, "Client", CountingClient)

    # 1. Default status is OFFLINE; cache_only returns 204 before any generation
    status_off = client.get("/api/v1/advisor/status", headers=headers)
    assert status_off.status_code == 200
    assert status_off.headers.get("cache-control") == "no-store"
    assert status_off.json()["online_enabled"] is False
    assert status_off.json()["llm_configured"] is True
    assert status_off.json()["effective_mode"] == "offline_analytical_engine"

    empty_cache = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&locale=en&cache_only=true",
        headers=headers,
    )
    assert empty_cache.status_code == 204

    # 2. Offline brief generation never touches LLM and gets cached
    off_first = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&locale=en",
        headers=headers,
    )
    assert off_first.status_code == 200
    assert off_first.json()["mode"] == "offline_analytical_engine"
    assert off_first.json()["cached"] is False
    assert call_count == 0

    off_cached = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&locale=en&cache_only=true",
        headers=headers,
    )
    assert off_cached.status_code == 200
    assert off_cached.json()["mode"] == "offline_analytical_engine"
    assert off_cached.json()["cached"] is True
    assert call_count == 0

    # 3. Switch ONLINE via CLI -> status flips instantly, online cache starts empty (204)
    assert advisor_mode_cli(["online"]) == 0
    assert get_advisor_mode_state().online is True
    status_on = client.get("/api/v1/advisor/status", headers=headers)
    assert status_on.status_code == 200
    assert status_on.json()["effective_mode"] == "llm"

    assert (
        client.get(
            f"/api/v1/advisor/brief?company_id={company_id}&locale=en&cache_only=true",
            headers=headers,
        ).status_code
        == 204
    )

    # 4. First online generation calls LLM once; second request serves cache (0 extra calls)
    on_first = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&locale=en",
        headers=headers,
    )
    assert on_first.status_code == 200
    assert on_first.json()["mode"] == "llm"
    assert on_first.json()["cached"] is False
    assert on_first.json()["executive_summary"] == "Online summary #1"
    assert call_count == 1

    on_second = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&locale=en",
        headers=headers,
    )
    assert on_second.status_code == 200
    assert on_second.json()["cached"] is True
    assert on_second.json()["executive_summary"] == "Online summary #1"
    assert call_count == 1

    # 5. Toggling OFFLINE -> ONLINE preserves the cached online brief without re-calling LLM
    assert advisor_mode_cli(["offline"]) == 0
    assert (
        client.get(
            f"/api/v1/advisor/brief?company_id={company_id}&locale=en&cache_only=true",
            headers=headers,
        ).json()["mode"]
        == "offline_analytical_engine"
    )
    assert advisor_mode_cli(["online"]) == 0
    on_restored = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&locale=en&cache_only=true",
        headers=headers,
    )
    assert on_restored.status_code == 200
    assert on_restored.json()["cached"] is True
    assert on_restored.json()["executive_summary"] == "Online summary #1"
    assert call_count == 1

    # 6. Explicit refresh=true triggers a new LLM call and replaces cache
    on_refreshed = client.get(
        f"/api/v1/advisor/brief?company_id={company_id}&locale=en&refresh=true",
        headers=headers,
    )
    assert on_refreshed.status_code == 200
    assert on_refreshed.json()["cached"] is False
    assert on_refreshed.json()["executive_summary"] == "Online summary #2"
    assert call_count == 2

    # 7. Reset clears runtime override and returns to env default (OFFLINE)
    assert advisor_mode_cli(["reset"]) == 0
    assert get_advisor_mode_state().source == "env_default"
    assert get_advisor_mode_state().online is False

