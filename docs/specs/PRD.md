# Product Requirements Document (PRD) — StratOS

- **Document Status:** `ACTIVE`
- **Rubric Coverage:** `PRES-01..05`, `DEMO-01..04`

## 1. Project Identity (`PRES-01`, `PRES-02`)

- **Project Topic (`PRES-01`):** **StratOS** — An ML-Driven Executive & Decision Support System (ESS/DSS) for Multi-Company Financial, Competitive, and Strategic Decision-Making.
- **Aim of the Project (`PRES-02`):** Deliver a self-contained, offline-capable executive decision support platform that unifies multi-company financial drill-downs, macroeconomic overlays, machine-learning forecasting, anomaly risk triage, What-If scenario simulation, and grounded executive advisory into a single role-governed workspace.

## 2. Measurable Objectives (`PRES-03` — 5 Objectives)

1. **OBJ-1 (Executive KPI Visibility & Drill-Down):** Consolidate 6 years (2021–2026) of multi-company financial data with YoY/MoM KPI cards, Plan-vs-Actual variance tracking, and Company -> Period -> Region -> Product Line drill-down.
2. **OBJ-2 (External Context & Predictive Intelligence):** Integrate real bundled FRED macroeconomic series (`CPI`, `Fed Funds`, `GDP`, `INDPRO`) with `scikit-learn` forecasting (`HistGradientBoostingRegressor` & `Ridge`) and automated anomaly detection (`IsolationForest` + Z-score) reporting `MAPE`, `MAE`, and `R2`.
3. **OBJ-3 (Interactive Decision Support):** Provide a real-time What-If strategic lever simulator and an Executive Decision Advisor grounded in live database metrics with an automatic 100% deterministic offline analytical engine.
4. **OBJ-4 (Unified Discovery & Governance):** Enable instant multi-entity search across 4 core domains (`Companies`, `Anomalies`, `Scenarios`, `Reports`) and strict server/UI RBAC Admin CRUD across 3 distinct actors (`executive`, `analyst`, `admin`).
5. **OBJ-5 (Bilingual Enterprise UX):** Deliver 100% English (`en`) and Russian (`ru`) UI translation with zero hardcoded strings and CI-enforced dictionary key parity.

## 3. Competitive Analysis (`PRES-04` — 3 Real Competitors)

| Capability / Differentiator | Tableau | Microsoft Power BI | Anaplan | **StratOS** |
| :--- | :---: | :---: | :---: | :---: |
| Executive KPI & Plan-vs-Actual Drill-Down | Yes | Yes | Yes | **Yes** |
| Built-in `scikit-learn` Forecasting + `MAPE`/`R2` | Limited | Add-on / Paid | Partial | **Yes (Native)** |
| Interactive What-If + Anomaly Triage + Decision Advisor | No (separate tools) | Partial (Copilot cloud) | Planning only | **Yes (Unified)** |
| 100% Offline Local Execution (Zero Cloud Lock-in) | Desktop only | Partial | No (SaaS only) | **Yes (PostgreSQL 16 + Local ML)** |
| Zero-Config EN/RU UI + Localized Reports & Advisory | UI Only (Manual Labels) | UI Only (Manual Labels) | Manual Workspace Setup | **Yes (838 Keys + Narratives)** |

## 4. SWOT Analysis (`PRES-05`)

| **Strengths (Internal +)** | **Weaknesses (Internal -)** |
| :--- | :--- |
| - Unifies BI drill-down, ML forecasting, anomaly detection, What-If simulation, and executive advisory in one clean stack.<br>- Local containerized PostgreSQL 16 ACID persistence + Alembic migrations + `TIMESTAMPTZ` + bundled FRED macro CSV + pure `scikit-learn` ML + hybrid Decision Advisor.<br>- Strict RBAC (`403` enforced server-side, draft filtering, author delete ownership) and CI-verified bilingual EN/RU UI & API error parity. | - Single-node OLTP PostgreSQL instance is suited for mid-market and demo workloads rather than petabyte cloud OLAP warehouses (e.g., Snowflake/BigQuery).<br>- Predictive intelligence runs on local `scikit-learn` models, while the Decision Advisor falls back to deterministic analytical rules when no external `LLM_API_KEY` is configured. |
| **Opportunities (External +)** | **Threats (External -)** |
| - High demand among mid-market CFOs and executive teams for lightweight, self-hosted decision intelligence without enterprise seat licensing.<br>- Horizontal scaling via PostgreSQL read replicas / TimescaleDB hypertables, enterprise SSO, pluggable LLM endpoints (`LLM_BASE_URL`), and additional locales (`kk`). | - Entrenched enterprise BI suites (Power BI, Tableau) bundling cloud analytics features.<br>- Poor financial data hygiene during manual CSV uploads if strict schema validation is bypassed. |

## 5. Actors & Roles (`PRES-06`, `DEMO-04` — 3 Actors)

1. **Executive (`executive`):** C-level decision-maker accessing KPI dashboards, competitor macro benchmarks, ML forecasts, What-If simulations, Decision Advisor briefs, executive reports, and global search.
2. **Financial / Business Analyst (`analyst`):** All analytical capabilities plus anomaly detection scanning/triage (`open -> investigating -> mitigated/dismissed`), CSV financial data ingestion, and report authoring.
3. **System Administrator (`admin`):** Full platform access plus exclusive `/admin` CRUD governance over users/roles, companies/competitors, macro indicators, alert thresholds, audit logs, and one-click demo DB reset.

## 6. Core Functionalities (`DEMO-01` — 11 End-to-End Features)

| # | Feature ID | Name | Primary Actor(s) | Touched Entities | Work Package |
| :---: | :--- | :--- | :--- | :--- | :---: |
| 1 | `F-01` | JWT Auth, Profiles, RBAC & 1-Click Demo Login | All | `users`, `roles`, `audit_logs` | `Phase 1` |
| 2 | `F-02` | Interactive Executive KPI Dashboard & Multi-Level Drill-Down | All | `companies`, `financial_records` | `WP-01` |
| 3 | `F-03` | Competitor Benchmark & FRED Macro Trend Overlay | All | `companies`, `financial_records`, `macro_indicators` | `WP-01` |
| 4 | `F-04` | ML + Statistical Anomaly Detection & Risk Triage | Analyst, Admin | `anomalies`, `alert_thresholds`, `financial_records` | `WP-02` |
| 5 | `F-05` | ML Forecasting Engine (`HistGradientBoosting` / `Ridge`) | All | `forecast_runs`, `financial_records`, `macro_indicators` | `WP-03` |
| 6 | `F-06` | Interactive What-If Scenario Simulator & Comparison | All | `scenarios`, `financial_records`, `macro_indicators` | `WP-03` |
| 7 | `F-07` | Executive Decision Advisor (LLM + Offline Engine) | All | `companies`, `anomalies`, `forecast_runs`, `scenarios` | `WP-03` |
| 8 | `F-08` | Analytical Reports (Create/Edit/Export MD & HTML-PDF) & CSV Import | Analyst, Admin, Exec | `reports`, `financial_records`, `audit_logs` | `WP-02` |
| 9 | `F-09` | Global Multi-Entity Search (`DEMO-03`, 4 entity types) | All | `companies`, `anomalies`, `scenarios`, `reports` | `WP-04` |
| 10 | `F-10` | Admin Panel CRUD, Audit Log & 1-Click DB Reset (`DEMO-04`) | Admin | `users`, `roles`, `companies`, `macro_indicators`, `alert_thresholds`, `audit_logs` | `WP-04` |
| 11 | `F-11` | Bilingual Localization (`en` + `ru`, `DEMO-02`) | All | `users` (`preferred_locale`), `frontend/locales/{en,ru}/*.json` | `Phase 1` + all WPs |

## 7. Multilanguage & Search Contracts (`DEMO-02`, `DEMO-03`)

- **Supported Locales (`2`):** `en` (English) and `ru` (Russian) stored in modular namespace JSONs under `frontend/locales/{en,ru}/*.json`, verified by `scripts/checks/check-i18n-parity.py`.
- **Searchable Entity Types (`4`):** `1. Companies`, `2. Anomalies / Risks`, `3. Saved Scenarios`, `4. Strategic Reports`.
