# StratOS Defense Q&A Engineering Guide

Quick technical reference for **Abdurakhmanov Daniyel** and **Kirillov Grigoriy** to answer deep architecture, ML, RBAC, database, and search questions confidently during the 180-minute offline defense.

---

## 1. "Where is the ML / intelligence if you run offline without an API key?"

- **Predictive Analytics (100% local `scikit-learn`, always active):**
  - **Forecasting (`backend/app/services/ml_forecast.py`):** Trains `HistGradientBoostingRegressor` and `Ridge` regression on 2021–2026 monthly company financials joined with bundled US FRED macroeconomic indicators (`CPI_YOY`, `FED_FUNDS`, `GDP_GROWTH`, `INDPRO`), lag features, rolling means, and calendar seasonality. Reports holdout accuracy (`MAPE`, `MAE`, `R²`), confidence intervals, and permutation/coefficient feature importances.
  - **Anomaly Detection (`backend/app/services/anomaly_detector.py`):** Combines unsupervised `IsolationForest` (multivariate outlier scoring across revenue, EBITDA margin, cash flow, and market share) with rolling 6-month Z-scores and configurable `AlertThreshold` rules (global + per-company overrides).
- **Hybrid Decision Advisor (`backend/app/services/decision_advisor.py`):**
  - Aggregates live KPIs, latest forecast runs, open anomalies, and What-If scenarios into a structured context snapshot.
  - When `LLM_API_KEY` + `LLM_BASE_URL` are configured, iterates through `LLM_MODEL` and `LLM_FALLBACK_MODELS` on quota/server/timeout errors (failing fast on `401`/`403`) and displays the active `model_used` on `/advisor`; when offline or unconfigured, switches seamlessly to the deterministic rule-based analytical engine so the defense demo never fails without internet.

---

## 2. "How are PostgreSQL 16, migrations, timestamps, and test isolation implemented?"

- **Database Engine (`backend/app/db/session.py`, `docker-compose.yml`):** Containerized PostgreSQL 16 (`postgres:16-alpine`) with ICU UTF-8 collation (accurate Cyrillic case folding), `psycopg` v3 driver (`postgresql+psycopg`), and `pool_pre_ping=True`.
- **Schema Migrations (`backend/alembic/`, `backend/app/db/migrations.py`):** Versioned via **Alembic** (`0001_initial_stratos_schema`) instead of raw `create_all`. `upgrade_db_to_head()` runs automatically on FastAPI startup (`main.py`), `make db-migrate`, and `make seed-reset`, including safe in-place conversion of legacy timestamps.
- **Timezone Safety (`backend/app/models/entities.py`):** All 12 timestamp columns across the 11 relational tables use `DateTime(timezone=True)` (`TIMESTAMPTZ` in PostgreSQL) with timezone-aware `datetime.now(UTC)`.
- **Order-Independent Tests (`backend/tests/conftest.py`):** Seeds `stratos_test` once per session, then wraps every pytest test function in an outer `Connection.begin()` transaction with `Session(bind=conn, join_transaction_mode="create_savepoint")` and rolls back on teardown—meaning even `TRUNCATE ... RESTART IDENTITY CASCADE` tests never leak state to sibling tests.

---

## 3. "How do Authentication, RBAC, and Resource Ownership work?"

- **Authentication (`backend/app/core/security.py`, `backend/app/api/v1/auth.py`):** PBKDF2-SHA256 salted password hashes (stdlib `hashlib.pbkdf2_hmac`), signed JWT bearer tokens (`PyJWT`), plus 1-click demo accounts (`ceo@stratos.local`, `analyst@stratos.local`, `admin@stratos.local`) controlled by a runtime `DEMO_LOGIN_ENABLED` toggle (`scripts/demo_login.py`, returning `403` and hiding quick-login/role-switcher controls when disabled in production).
- **Server-Enforced RBAC (`backend/app/core/deps.py`):**
  - `require_roles("admin")` guards every `/api/v1/admin/*` route (HTTP `403` for `executive` and `analyst`, HTTP `401` when unauthenticated), mirrored by `RequireAdmin` in `frontend/src/App.tsx`.
  - `require_roles("analyst", "admin")` guards anomaly scanning/triage, CSV financial import, and report authoring.
- **Fine-Grained Visibility & Ownership:**
  - **Draft Reports (`backend/app/api/v1/reports.py`, `backend/app/services/global_search.py`):** `executive` users only see `published` reports (both in `/reports` and `/search`), receiving `403` on unpublished draft/archived report fetch or export; `analyst` and `admin` see all statuses.
  - **Delete Ownership (`reports.py`, `scenario_simulator.py`):** Only the resource author (`author_id` / `created_by_id`) or an `admin` can delete a report or scenario (`403` for other analysts).
  - **Full Admin CRUD (`backend/app/api/v1/admin.py`, `backend/app/services/admin_crud.py`):** Full Create/Read/Update/Delete across Users, Companies, Macro Indicators, and Alert Thresholds (supporting both global and per-company overrides with explicit `NULL`-safe uniqueness checks), with every mutation recorded in `audit_logs`.

---

## 4. "How do Bilingual Search, Deep-Links, and Localization work?"

- **4-Entity Grouped Global Search (`backend/app/services/global_search.py`, `frontend/src/pages/SearchPage.tsx`):**
  - Searches across `Companies`, `Anomalies`, `Scenarios`, and `Reports` with SQL `LIKE` escaping in EN and bilingual Cyrillic case-folding + Russian inflection stemming (e.g., matching `"маржа"` / `"маржи"`, `"рецессия"` / `"рецессии"`) in RU.
  - Displays results grouped into visual category sections with live hit counts, filter chips, highlighted snippets, and exact record deep-links (`/dashboard?company_id=`, `/anomalies?company_id=&anomaly_id=`, `/scenarios?company_id=&scenario_id=`, `/reports?company_id=&report_id=`) that automatically switch company context, highlight, and open/load the target record.
- **Zero-Hardcode Localization (`frontend/locales/{en,ru}/*.json`, `frontend/src/lib/error-i18n.ts`):**
  - **841 keys** across 10 modular namespaces verified in CI by `scripts/checks/check-i18n-parity.py`.
  - Backend domain records (anomalies, scenarios, reports, advisor briefs) localize on the server (`backend/app/services/content_i18n.py`), while server `HTTPException` and FastAPI `422` validation details translate automatically in `frontend/src/lib/api.ts` via `error-i18n.ts` when Russian mode is active.

---

## 5. "How is Frontend Performance Handled?"

- **Route & Vendor Code Splitting (`frontend/src/App.tsx`, `frontend/vite.config.ts`):**
  - All 10 pages load lazily via `React.lazy` + `<Suspense>`.
  - Rollup `manualChunks` separates `vendor-react`, `vendor-query`, `vendor-icons`, and `vendor-charts` (`recharts`/`d3`), cutting initial entry JS from `~1.07 MB` down to `~142 kB` (`~45 kB` gzip) with zero Vite `> 500 kB` chunk warnings and deferring chart bundles until chart pages are visited.

---

## 6. Exam-Day Pre-Flight Commands

```bash
make db-up && make seed-reset
python3 scripts/verify.py
make e2e
make dev
```
