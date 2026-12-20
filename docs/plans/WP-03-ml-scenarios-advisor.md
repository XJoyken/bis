# WP-03: ML Forecasting Engine, What-If Simulator & Decision Advisor

- **Branch:** `feat/ml-forecast-scenarios-advisor`
- **Depends On:** `Phase 1` (`main` after foundation merge)
- **Can Run In Parallel With:** `WP-01`, `WP-02`, `WP-04`
- **Target Rubric IDs:** `DEMO-01` (`F-05`, `F-06`, `F-07`), `DEMO-02`

## 1. Exact Scope & Non-Goals

### In Scope
- **ML Forecasting Engine (`/forecasts`):**
  - Real `scikit-learn` training & walk-forward backtest (`HistGradientBoostingRegressor` and `Ridge`) using lag (`1, 2, 3, 6, 12`), seasonality (`sin/cos`), rolling stats, and lagged FRED macro features.
  - Supports 5 target metrics (`revenue`, `net_profit`, `operating_cash_flow`, `sales_volume`, `market_share_pct`) for `3..12` months ahead.
  - Persists results in `forecast_runs`, returning point predictions, lower/upper confidence intervals, feature importance chart data, and backtest metrics (`MAPE`, `MAE`, `R2`).
- **Interactive What-If Scenario Simulator (`/scenarios`):**
  - Real-time sliders for: `price_change_pct`, `marketing_change_pct`, `cost_efficiency_pct`, `rate_shock_bps`, `inflation_shock_pct`, `competitor_aggression_pct`, and `horizon_months`.
  - Live recalculation of projected Revenue, Net Profit, Cash Flow, Market Share, and Break-even risk (`low`/`moderate`/`elevated`/`critical`); save, compare side-by-side, and delete scenarios.
- **Executive Decision Advisor (`/advisor`):**
  - Grounded in live DB metrics (current KPIs, high-severity anomalies, latest ML forecast, selected What-If scenario, competitor gaps).
  - Supports 1-click **"Executive Decision Brief"** and interactive Q&A returning structured recommendations (`action`, `rationale` with cited numbers, `risk_level`, `expected_impact`).
  - Uses generic `httpx` call to `LLM_BASE_URL/chat/completions` when `LLM_API_KEY` is configured (6s timeout), and seamlessly falls back to a rich **100% deterministic offline analytical engine** in `en` or `ru`.

### Non-Goals (Strictly Out of Scope)
- Do NOT install `xgboost`, `lightgbm`, `prophet`, or vendor-specific LLM SDKs.
- Do NOT mention forbidden AI tool/vendor names in commits, PR text, or code comments (see `.githooks/commit-msg`).

## 2. File Ownership Boundaries

### Allowed Files (Whitelist)
- `backend/app/schemas/forecasts.py`
- `backend/app/schemas/scenarios.py`
- `backend/app/schemas/advisor.py`
- `backend/app/services/ml_forecast.py`
- `backend/app/services/scenario_simulator.py`
- `backend/app/services/decision_advisor.py`
- `backend/app/api/v1/forecasts.py`
- `backend/app/api/v1/scenarios.py`
- `backend/app/api/v1/advisor.py`
- `backend/tests/test_ml_scenarios_advisor.py`
- `frontend/src/pages/ForecastingPage.tsx`
- `frontend/src/pages/ScenariosPage.tsx`
- `frontend/src/pages/AdvisorPage.tsx`
- `frontend/src/features/forecasts/**`
- `frontend/src/features/scenarios/**`
- `frontend/src/features/advisor/**`
- `frontend/locales/en/forecasts.json`, `frontend/locales/ru/forecasts.json`
- `frontend/locales/en/scenarios.json`, `frontend/locales/ru/scenarios.json`
- `frontend/locales/en/advisor.json`, `frontend/locales/ru/advisor.json`

### Do Not Touch
- `backend/app/models/entities.py`, `backend/app/db/seed.py`, `backend/app/api/v1/router.py`
- `frontend/src/App.tsx`, `frontend/src/components/layout/**`, `frontend/locales/{en,ru}/common.json`
- Any files belonging to `WP-01`, `WP-02`, `WP-04`

## 3. Exact API Endpoints & Pydantic Contract

- `POST /api/v1/forecasts/run`
  - Body: `ForecastRunRequest` (`company_id`, `target_metric`, `model_name`: `"HistGradientBoostingRegressor" | "Ridge"`, `horizon_months`: `3..12`).
  - Returns `ForecastRunResponse` (`id`, `company_id`, `target_metric`, `model_name`, `horizon_months`, `metrics`: `{mape, mae, r2}`, `feature_importances`, `historical_points`, `forecast_points` with `lower_ci`/`upper_ci`).
- `GET /api/v1/forecasts/latest?company_id={id}&target_metric={opt}` -> `list[ForecastRunResponse]`.
- `POST /api/v1/scenarios/simulate`
  - Body: `ScenarioSimulateRequest` (`company_id`, `horizon_months`, 6 lever floats).
  - Returns `ScenarioSimulationResult` (`baseline_totals`, `projected_totals`, `delta_pct`, `monthly_comparison`, `breakeven_risk_level`).
- `GET /api/v1/scenarios?company_id={opt}`, `POST /api/v1/scenarios` (save), `DELETE /api/v1/scenarios/{id}`.
- `GET /api/v1/advisor/brief?company_id={id}&scenario_id={opt}&locale={en|ru}` -> `AdvisorResponse` (`mode`: `"llm" | "offline_analytical_engine"`, `generated_at`, `executive_summary`, `context_snapshot`, `recommendations: list[AdvisorRecommendation]`, `follow_up_prompts`).
- `POST /api/v1/advisor/ask` -> Body: `AdvisorAskRequest` (`company_id`, `question`, `scenario_id`, `locale`) -> returns `AdvisorResponse`.

## 4. UI & i18n Keys Checklist

- Recharts forecast visualization must show historical line + forecast line + shaded confidence band (`Area`/`ComposedChart`) + horizontal bar chart for feature importances + KPI badges for `MAPE`, `MAE`, `R2`.
- Scenario Simulator updates projected metrics reactively as sliders move (debounced API call) and supports comparing 2 saved scenarios side-by-side.
- Advisor UI displays clear badge (`Offline Analytical Engine` vs `LLM Connected`), cited DB metric chips, and 1-click Executive Decision Brief button.
- 100% key parity across `en` and `ru` for `forecasts.json`, `scenarios.json`, and `advisor.json`.

## 5. Definition of Done

- [ ] `backend/tests/test_ml_scenarios_advisor.py` verifies: real `HistGradientBoostingRegressor` & `Ridge` training with finite `MAPE`/`MAE`/`R2` and `lower_ci <= point_pred <= upper_ci`, deterministic What-If directional sensitivity (higher price/efficiency increases profit; severe rate/competitor shock raises risk), scenario save/delete, and offline Decision Advisor returning grounded numeric citations in both `en` and `ru`.
- [ ] `python3 scripts/verify.py` passes cleanly (`ruff`, `pytest`, `tsc`, `eslint`, `vite build`, `check-i18n-parity`).
- [ ] Zero console/network errors on `/forecasts`, `/scenarios`, and `/advisor` in both `en` and `ru`.
