# WP-02: Anomaly Detection, Risk Triage, Strategic Reports & CSV Import

- **Branch:** `feat/anomalies-and-reports-csv`
- **Depends On:** `Phase 1` (`main` after foundation merge)
- **Can Run In Parallel With:** `WP-01`, `WP-03`, `WP-04`
- **Target Rubric IDs:** `DEMO-01` (`F-04`, `F-08`), `DEMO-02`

## 1. Exact Scope & Non-Goals

### In Scope
- **Anomaly, Negative Trend & Risk Detection (`/anomalies`):**
  - Automated scan combining `scikit-learn` `IsolationForest`, 6-month rolling Z-score, and `alert_thresholds` plan-miss rules to flag revenue drops, margin compression, cash-flow stress, and market-share erosion.
  - Risk triage UI & API: filter by `severity` (`low`/`medium`/`high`/`critical`), `status` (`open`/`investigating`/`mitigated`/`dismissed`), `company_id`, assign to an analyst user, and save `resolution_notes`.
  - RBAC: all authenticated roles can view anomalies; `POST /scan` and `PATCH /{id}` require `analyst` or `admin` (`403` for `executive`).
- **Strategic Reports & CSV Financial Import (`/reports`):**
  - CRUD for executive analytical reports linked to a `company_id` and optional `scenario_id`, including one-click auto-drafting from live DB metrics.
  - Export endpoint returning `.md` download or clean printable HTML-to-PDF view (`window.print()` ready).
  - Analyst CSV upload endpoint & UI (`POST /api/v1/reports/import-csv`) with strict column/type validation, idempotent upsert into `financial_records`, row summary report, and `audit_logs` entry (`403` for `executive`).

### Non-Goals (Strictly Out of Scope)
- Do NOT implement ML time-series forecasting (`WP-03`), What-If sliders (`WP-03`), global search (`WP-04`), or Admin CRUD (`WP-04`).
- Do NOT add server-side headless Chromium PDF binaries; use clean printable HTML (`@media print`) + Markdown export for 100% macOS/Fedora portability.

## 2. File Ownership Boundaries

### Allowed Files (Whitelist)
- `backend/app/schemas/anomalies.py`
- `backend/app/schemas/reports.py`
- `backend/app/services/anomaly_detector.py`
- `backend/app/services/report_exporter.py`
- `backend/app/services/csv_importer.py`
- `backend/app/api/v1/anomalies.py`
- `backend/app/api/v1/reports.py`
- `backend/tests/test_anomalies_reports_csv.py`
- `frontend/src/pages/AnomaliesPage.tsx`
- `frontend/src/pages/ReportsPage.tsx`
- `frontend/src/features/anomalies/**`
- `frontend/src/features/reports/**`
- `frontend/locales/en/anomalies.json`, `frontend/locales/ru/anomalies.json`
- `frontend/locales/en/reports.json`, `frontend/locales/ru/reports.json`

### Do Not Touch
- `backend/app/models/entities.py`, `backend/app/db/seed.py`, `backend/app/api/v1/router.py`
- `frontend/src/App.tsx`, `frontend/src/components/layout/**`, `frontend/locales/{en,ru}/common.json`
- Any files belonging to `WP-01`, `WP-03`, `WP-04`

## 3. Exact API Endpoints & Pydantic Contract

- `GET /api/v1/anomalies?company_id={opt}&severity={opt}&status={opt}` -> `AnomalyListResponse` (`items`, `counts_by_severity`, `counts_by_status`, `assignable_analysts`).
- `POST /api/v1/anomalies/scan` (`analyst`, `admin`; `403` for `executive`)
  - Body: `AnomalyScanRequest` (`company_id: int | None`).
  - Returns `AnomalyScanResponse` (`scanned_records`, `new_anomalies`, `total_open_anomalies`).
- `PATCH /api/v1/anomalies/{anomaly_id}` (`analyst`, `admin`; `403` for `executive`)
  - Body: `AnomalyUpdateRequest` (`status`, `assigned_to_id`, `resolution_notes`).
  - Returns updated `AnomalyItem` and records an `ANOMALY_TRIAGE` audit log.
- `GET /api/v1/reports?company_id={opt}` -> `list[ReportItem]`.
- `POST /api/v1/reports` -> creates custom report or auto-generates `content_markdown` when `auto_generate=true` (`ReportCreateRequest`).
- `GET /api/v1/reports/{id}`, `PUT /api/v1/reports/{id}`, `DELETE /api/v1/reports/{id}`.
- `GET /api/v1/reports/{id}/export?format={md|html}` -> `Response` (`text/markdown` attachment or print-styled `text/html`).
- `POST /api/v1/reports/import-csv` (`analyst`, `admin`; `403` for `executive`)
  - Multipart CSV upload with required headers: `company_slug,period_date,region,product_line,revenue_actual,revenue_plan,cogs,opex,ebitda,net_profit_actual,net_profit_plan,operating_cash_flow,sales_volume,market_share_pct`.
  - Returns `CsvImportResponse` (`inserted`, `updated`, `rejected_rows`, `errors: list[str]`) + downloadable CSV template helper on UI.

## 4. UI & i18n Keys Checklist

- All anomaly severity/status badges, triage modals, scan button, report editor, export buttons, and CSV uploader validation states use `t('anomalies.*')` and `t('reports.*')`.
- Hide/disable triage & CSV upload actions gracefully for `executive` role with localized explanation while backend strictly returns `403`.
- Maintain 100% key parity across `en` and `ru` for `anomalies.json` and `reports.json`.

## 5. Definition of Done

- [ ] `backend/tests/test_anomalies_reports_csv.py` tests: `IsolationForest` + Z-score scan idempotency, triage state transitions, `403` for `executive` on scan/triage/CSV import, report CRUD + MD/HTML export, valid & invalid CSV ingestion.
- [ ] `python3 scripts/verify.py` passes cleanly (`ruff`, `pytest`, `tsc`, `eslint`, `vite build`, `check-i18n-parity`).
- [ ] Zero console/network errors across `/anomalies` and `/reports` in both `en` and `ru`.
