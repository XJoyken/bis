# WP-01: Executive KPI Dashboard, Drill-Down & Competitor Macro Analysis

- **Branch:** `feat/dashboard-and-competitors`
- **Depends On:** `Phase 1` (`main` after foundation merge)
- **Can Run In Parallel With:** `WP-02`, `WP-03`, `WP-04`
- **Target Rubric IDs:** `DEMO-01` (`F-02`, `F-03`), `DEMO-02`

## 1. Exact Scope & Non-Goals

### In Scope
- **Executive KPI Dashboard (`/dashboard`):**
  - 6 top-level KPI cards (`Revenue`, `Net Profit`, `EBITDA Margin`, `Operating Cash Flow`, `Sales Volume`, `Market Share`) with YoY and MoM percentage deltas.
  - **Plan vs Actual** bar/line chart (Recharts) + variance table with color-coded status (`on_track`, `watch`, `critical`).
  - **Multi-Level Interactive Drill-Down:** `Company` -> `Year / Quarter / Month` -> `Region` (`North America`, `Europe`, `APAC`) -> `Product Line` (`Enterprise Cloud`, `Analytics Suite`, `Edge Devices`).
- **Competitor & FRED Macro Analysis (`/competitors`):**
  - 6-year (2021–2026) monthly comparison of primary company (`Apex Dynamics Corp`) vs 3 competitors (`Vanguard Tech`, `Horizon Systems`, `Nordic Pulse`) across revenue, margin, and market share.
  - Overlay bundled FRED macroeconomic series (`CPI_YOY`, `FED_FUNDS`, `GDP_GROWTH`, `INDPRO`) onto company performance chart with Pearson correlation badge.

### Non-Goals (Strictly Out of Scope)
- Do NOT implement ML forecasting (`WP-03`), anomaly scanning (`WP-02`), What-If sliders (`WP-03`), global search (`WP-04`), or Admin CRUD (`WP-04`).
- Do NOT add external internet fetches for macro data; read strictly from `macro_indicators` in SQLite.

## 2. File Ownership Boundaries

### Allowed Files (Whitelist)
- `backend/app/schemas/dashboard.py`
- `backend/app/schemas/competitors.py`
- `backend/app/services/kpi_analytics.py`
- `backend/app/api/v1/dashboard.py`
- `backend/app/api/v1/competitors.py`
- `backend/tests/test_dashboard_competitors.py`
- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/pages/CompetitorsPage.tsx`
- `frontend/src/features/dashboard/**`
- `frontend/src/features/competitors/**`
- `frontend/locales/en/dashboard.json`, `frontend/locales/ru/dashboard.json`
- `frontend/locales/en/competitors.json`, `frontend/locales/ru/competitors.json`

### Do Not Touch
- `backend/app/models/entities.py`, `backend/app/db/seed.py`, `backend/app/api/v1/router.py`
- `frontend/src/App.tsx`, `frontend/src/components/layout/**`, `frontend/locales/{en,ru}/common.json`
- Any files belonging to `WP-02`, `WP-03`, `WP-04`

## 3. Exact API Endpoints & Pydantic Contract

All endpoints require authenticated JWT (`executive`, `analyst`, or `admin`).

- `GET /api/v1/dashboard/companies`
  - Returns `list[CompanySummary]` (`id`, `slug`, `name`, `ticker`, `sector`, `is_primary`, `brand_color`).
- `GET /api/v1/dashboard/summary?company_id={id}&year={2026}`
  - Returns `DashboardSummaryResponse`:
    - `company`: `CompanySummary`
    - `kpis`: `list[KpiMetricCard]` (`key`, `value`, `previous_value`, `yoy_delta_pct`, `mom_delta_pct`, `plan_value`, `plan_variance_pct`, `unit`)
    - `plan_vs_actual`: `list[PlanActualPoint]` (`period`, `revenue_actual`, `revenue_plan`, `net_profit_actual`, `net_profit_plan`, `variance_pct`, `status`)
- `GET /api/v1/dashboard/drilldown?company_id={id}&granularity={year|quarter|month}&year={opt}&quarter={opt}&region={opt}&product_line={opt}`
  - Returns `DrilldownResponse`: `filters_applied`, `available_regions`, `available_product_lines`, `series: list[DrilldownPoint]`, `breakdown_by_region: list[SegmentBreakdown]`, `breakdown_by_product: list[SegmentBreakdown]`.
- `GET /api/v1/competitors/comparison?start_year={2021}&end_year={2026}&metric={revenue|ebitda_margin|market_share_pct}`
  - Returns `CompetitorComparisonResponse`: `companies`, `timeline` (grouped by period with per-company values), `latest_rankings`.
- `GET /api/v1/competitors/macro-overlay?company_id={id}&series_code={CPI_YOY|FED_FUNDS|GDP_GROWTH|INDPRO}&company_metric={revenue|net_profit|market_share_pct}`
  - Returns `MacroOverlayResponse`: `series_code`, `indicator_name`, `unit`, `pearson_correlation`, `points: list[MacroOverlayPoint]`.

## 4. UI & i18n Keys Checklist

- Route every label, KPI title, axis legend, filter option, status badge, and empty state through `t('dashboard.*')` and `t('competitors.*')`.
- Maintain 100% key parity between `frontend/locales/en/{dashboard,competitors}.json` and `frontend/locales/ru/{dashboard,competitors}.json`.
- Clicking a bar/segment in Recharts drills down smoothly with a visible breadcrumb (`All Years -> 2026 -> North America -> Enterprise Cloud`) and one-click reset.

## 5. Definition of Done

- [ ] `backend/tests/test_dashboard_competitors.py` verifies: KPI math & YoY/MoM accuracy, multi-level drill-down filtering (year/quarter/month/region/product), 4-company comparison over 2021–2026, FRED macro overlay + correlation calculation, and `401` for unauthenticated calls.
- [ ] `python3 scripts/verify.py` passes cleanly (`ruff`, `pytest`, `tsc`, `eslint`, `vite build`, `check-i18n-parity`).
- [ ] Zero console/network errors when clicking through `/dashboard` and `/competitors` in both `en` and `ru`.
