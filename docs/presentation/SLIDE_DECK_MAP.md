# Presentation & Live Demo Traceability Map (`40 Points`) — StratOS

- **Exam Format:** Offline Project Presentation (180 min session, **English language**, ID required)
- **Verified Status:** **40 / 40 Points Ready** (`72/72 isolated pytest`, `7/7 Playwright E2E`, `839/839 EN/RU i18n keys`, Alembic + `TIMESTAMPTZ`)

## Part 1: Mandatory 7 Presentation Slides (`15 Points`)

| Slide # | Rubric ID | Mandatory Slide Title | Source Artifact in Repo | Speaker Notes (Exact Talking Points) |
| :---: | :--- | :--- | :--- | :--- |
| **1** | `PRES-01` | **Project Topic** | [PRD.md](../specs/PRD.md) §1 | **StratOS — ML-Driven Executive & Decision Support System (ESS/DSS)** combining `scikit-learn` forecasting/anomaly detection with a pluggable LLM / deterministic offline Decision Advisor. |
| **2** | `PRES-02` | **Aim of the Project** | [PRD.md](../specs/PRD.md) §1 | Build a self-contained, offline-capable ESS/DSS uniting KPI drill-downs, macroeconomic context, ML forecasting, anomaly triage, What-If simulation, and grounded advisory under strict RBAC. |
| **3** | `PRES-03` | **Objectives** (`5` items) | [PRD.md](../specs/PRD.md) §2 | Highlight `OBJ-1` (6-year KPI & Plan-vs-Actual drill-down), `OBJ-2` (FRED macro + `scikit-learn` forecasting + `IsolationForest` anomalies), `OBJ-3` (What-If + hybrid Decision Advisor), `OBJ-4` (grouped 4-entity search with deep-links & draft RBAC + full 4-tab Admin CRUD), `OBJ-5` (EN/RU 839-key UI & API error parity). |
| **4** | `PRES-04` | **Competitive Analysis** (`3` competitors) | [PRD.md](../specs/PRD.md) §3 | Contrast **Tableau**, **Microsoft Power BI**, and **Anaplan** vs **StratOS**: emphasize unified ML + What-If + Anomaly Triage + 100% offline local execution without enterprise seat lock-in. |
| **5** | `PRES-05` | **SWOT Analysis** | [PRD.md](../specs/PRD.md) §4 | Present concrete architectural strengths (local containerized PostgreSQL 16 ACID persistence, bundled FRED macro CSV, pure `scikit-learn` ML, strict RBAC, CI-verified EN/RU parity), honest weaknesses (single-node OLTP PostgreSQL vs petabyte cloud OLAP warehouses like Snowflake/BigQuery; structured offline advisor heuristics), opportunities (PostgreSQL read replicas / TimescaleDB hypertables, enterprise SSO, additional locales like `kk`), and threats (incumbent BI suites). |
| **6** | `PRES-06` | **Use-Case Diagram** | [USE_CASE_DIAGRAM.md](../architecture/USE_CASE_DIAGRAM.md) | Export high-contrast diagram showing **3 actors** (`Executive`, `Financial Analyst`, `System Administrator`) mapped to **17 use cases** across 3 role access tiers (`Shared`, `Analyst + Admin`, `Admin Only`) covering `/dashboard`..`/admin`. |
| **7** | `PRES-07` | **ER Diagram** | [ER_DIAGRAM.md](../architecture/ER_DIAGRAM.md) | Export high-contrast PostgreSQL 16 diagram showing **11 normalized tables** (`roles`, `users`, `companies`, `financial_records`, `macro_indicators`, `alert_thresholds`, `anomalies`, `forecast_runs`, `scenarios`, `reports`, `audit_logs`) managed via **Alembic migrations** with `TIMESTAMPTZ`, native `SERIAL` PKs, and foreign key constraints. |

## Part 2: 5-Minute Live Offline Demo Script (`25 Points`)

| Time | Rubric ID | Weight | Exact Live Actions on Screen | Seed Account / Input |
| :---: | :--- | :---: | :--- | :--- |
| **0:00–0:40** | `DEMO-02` | **5 pts** | On `/login`, switch **`EN -> RU`**, click **1-Click Executive Login** (`ceo@stratos.local`), reload page to prove Russian persistence, then toggle back to **`EN`**. | `ceo@stratos.local` |
| **0:40–1:40** | `DEMO-01` | **10 pts** | On `/dashboard`, show 6 KPI cards + Plan vs Actual + click a bar to drill down (`Year -> Month -> Region -> Product`). Open `/competitors` to show 4-company 2021–2026 share + FRED `FED_FUNDS`/`CPI_YOY` correlation. | `ceo@stratos.local` (`Apex Dynamics Corp`) |
| **1:40–2:50** | `DEMO-01` | *(cont.)* | Open `/forecasts`, run `HistGradientBoostingRegressor` (`MAPE`, `MAE`, `R2`, confidence band, feature importance). Open `/scenarios`, adjust sliders live & compare 2 saved scenarios. Open `/advisor`, show `Offline Analytical Engine` Decision Brief + click a follow-up Q&A prompt. | `ceo@stratos.local` |
| **2:50–3:40** | `DEMO-01` | *(cont.)* | Switch role via top-right header role switcher to **Analyst** (`analyst@stratos.local`). On `/anomalies`, run `Scan Anomalies` and triage an open Europe Edge Devices risk. On `/reports`, show draft reports unlocked for Analysts, auto-generate or export `.md` / printable HTML-PDF, and show CSV import panel. | `analyst@stratos.local` |
| **3:40–4:15** | `DEMO-03` | **5 pts** | Search `"Apex"` and `"Recession"` via topbar -> `/search` showing **grouped sections** across **4 entities** (`Companies`, `Anomalies`, `Scenarios`, `Reports`), filter chips, role-filtered drafts, and exact record deep-links (`?company_id=&scenario_id=`, `?report_id=`, `?anomaly_id=`). | `analyst@stratos.local` |
| **4:15–5:00** | `DEMO-04` | **5 pts** | Navigate to `/admin` as Analyst -> prove **`Access Restricted (403)`**. Switch role via top-right header switcher to **Administrator** (`admin@stratos.local`) -> tour all **4 tabs** (Users CRUD, Companies CRUD, Macro & Alert Thresholds full Create/Edit/Delete CRUD, Audit Log + 1-click Demo DB Reset). | `analyst` -> `admin@stratos.local` |

## Pre-Defense Offline Checklist

- [x] Verified `make db-up && make seed-reset && make e2e` passes 100% locally offline (`7/7` E2E gates, `72/72` isolated pytest, `0` console/5xx errors, `1280x720` projector layout clean).
- [x] Exported clean presentation slides (Slides 1–8, zero internal rubric codes) to [StratOS_Defense_Presentation.pptx](StratOS_Defense_Presentation.pptx) and [StratOS_Defense_Presentation.pdf](StratOS_Defense_Presentation.pdf) with embedded speaker notes and high-DPI diagrams, plus Q&A prep in [DEFENSE_QA_GUIDE.md](DEFENSE_QA_GUIDE.md).
