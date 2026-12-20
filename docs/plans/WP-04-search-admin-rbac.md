# WP-04: Global Multi-Entity Search & RBAC Admin Panel

- **Branch:** `feat/global-search-and-admin-rbac`
- **Depends On:** `Phase 1` (`main` after foundation merge)
- **Can Run In Parallel With:** `WP-01`, `WP-02`, `WP-03`
- **Target Rubric IDs:** `DEMO-03` (5 pts), `DEMO-04` (5 pts), `DEMO-02`

## 1. Exact Scope & Non-Goals

### In Scope
- **Global Multi-Entity Search (`/search`, `DEMO-03` — 5 pts):**
  - Unified backend query searching accurately across **4 entity types**: `companies`, `anomalies`, `scenarios`, and `reports`.
  - Dedicated `/search` page with instant query input, entity-type filter chips (All / Companies / Anomalies / Scenarios / Reports), hit counts per type, highlighted snippets, and direct jump links to target pages.
- **Admin Panel with Strict RBAC & Full CRUD (`/admin`, `DEMO-04` — 5 pts):**
  - Backend strictly enforces `require_roles("admin")` on every `/api/v1/admin/*` endpoint (`403 Forbidden` for `executive` and `analyst`, `401` for unauthenticated).
  - Organized 4-tab Admin UI (guarded on frontend so non-admins see a clean Access Denied state):
    1. **Users & Roles:** List, Create user, Update role/active status/department, Delete user (prevent deleting self or last admin).
    2. **Companies / Competitors:** List, Create, Edit (`name`, `ticker`, `sector`, `headquarters`, `is_primary`, `brand_color`), Delete.
    3. **Macro Indicators & Alert Thresholds:** View/Create/Update/Delete macro indicator rows + Update `warn_value` / `critical_value` thresholds.
    4. **System Audit Log & 1-Click Demo DB Reset:** Paginated/filterable audit trail table + confirmation modal triggering `POST /api/v1/admin/reset-demo-db` (calls idempotent `reset_and_seed_db()`).

### Non-Goals (Strictly Out of Scope)
- Do NOT alter DB table definitions (`entities.py`) or build charts belonging to `WP-01`/`WP-03`.
- Do NOT allow non-admin users to trigger DB reset or view `/admin` endpoints.

## 2. File Ownership Boundaries

### Allowed Files (Whitelist)
- `backend/app/schemas/search.py`
- `backend/app/schemas/admin.py`
- `backend/app/services/global_search.py`
- `backend/app/services/admin_crud.py`
- `backend/app/api/v1/search.py`
- `backend/app/api/v1/admin.py`
- `backend/tests/test_search_and_admin_rbac.py`
- `frontend/src/pages/SearchPage.tsx`
- `frontend/src/pages/AdminPage.tsx`
- `frontend/src/features/search/**`
- `frontend/src/features/admin/**`
- `frontend/locales/en/search.json`, `frontend/locales/ru/search.json`
- `frontend/locales/en/admin.json`, `frontend/locales/ru/admin.json`

### Do Not Touch
- `backend/app/models/entities.py`, `backend/app/db/seed.py`, `backend/app/api/v1/router.py`
- `frontend/src/App.tsx`, `frontend/src/components/layout/**`, `frontend/locales/{en,ru}/common.json`
- Any files belonging to `WP-01`, `WP-02`, `WP-03`

## 3. Exact API Endpoints & Pydantic Contract

- `GET /api/v1/search?q={query}&types={comma_separated_opt}&limit={20}` (all authenticated roles)
  - Returns `GlobalSearchResponse`: `query`, `total_hits`, `counts_by_type: dict[str, int]`, `results: list[SearchHit]` (`entity_type`, `entity_id`, `title`, `subtitle`, `badge`, `route_path`).
- **Admin Endpoints (ALL require `admin` role -> `403` for `executive` and `analyst`):**
  - `GET /api/v1/admin/roles` -> `list[RoleRead]`
  - `GET /api/v1/admin/users`, `POST /api/v1/admin/users`, `PATCH /api/v1/admin/users/{id}`, `DELETE /api/v1/admin/users/{id}`
  - `GET /api/v1/admin/companies`, `POST /api/v1/admin/companies`, `PUT /api/v1/admin/companies/{id}`, `DELETE /api/v1/admin/companies/{id}`
  - `GET /api/v1/admin/macro`, `POST /api/v1/admin/macro`, `PUT /api/v1/admin/macro/{id}`, `DELETE /api/v1/admin/macro/{id}`
  - `GET /api/v1/admin/thresholds`, `PUT /api/v1/admin/thresholds/{id}`
  - `GET /api/v1/admin/audit-logs?limit={50}&action={opt}`
  - `POST /api/v1/admin/reset-demo-db` -> returns `ResetDbResponse` (`status`, `counts`: `{users, companies, financial_records, macro_indicators, anomalies, scenarios, reports}`).

## 4. UI & i18n Keys Checklist

- Topbar search shortcut routes cleanly to `/search?q=...`, and `/search` reads `?q=` from URL query params so bookmarks and deep links work seamlessly.
- Every Admin tab, table header, form modal, validation error, toast, and reset confirmation dialog uses `t('admin.*')` and `t('search.*')`.
- 100% key parity across `en` and `ru` for `search.json` and `admin.json`.

## 5. Definition of Done

- [ ] `backend/tests/test_search_and_admin_rbac.py` verifies: search returns accurate hits across all 4 entity types + type filters, `403 Forbidden` for BOTH `executive` and `analyst` across `/api/v1/admin/*`, full CRUD lifecycle for Users, Companies, Macro Indicators, and Thresholds, Audit Log recording, and 1-click Demo DB Reset idempotency.
- [ ] `python3 scripts/verify.py` passes cleanly (`ruff`, `pytest`, `tsc`, `eslint`, `vite build`, `check-i18n-parity`).
- [ ] Zero console/network errors across `/search` and all 4 tabs of `/admin` in both `en` and `ru`.
