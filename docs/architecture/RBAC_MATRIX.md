# Role-Based Access Control (RBAC) Matrix (`DEMO-04`) — StratOS

- **Document Status:** `ACTIVE`
- **Security Invariant:** Every permission cell below is enforced **both** in FastAPI dependencies (`401 Unauthorized` / `403 Forbidden`) **and** in React route/UI guards. Client-side hiding alone is insufficient.

## Permission Matrix (`C` = Create, `R` = Read, `U` = Update, `D` = Delete)

| Resource / API Prefix | Unauthenticated | `executive` | `analyst` | `admin` |
| :--- | :---: | :---: | :---: | :---: |
| `/api/v1/auth/login`, `/auth/demo-accounts`, `/health` | `R / Execute` | `R / Execute` | `R / Execute` | `R / Execute` |
| `/api/v1/auth/me` (Own Profile & Locale) | `401` | `R, U` | `R, U` | `R, U` |
| `/api/v1/dashboard/*`, `/api/v1/competitors/*` | `401` | `R` | `R` | `R` |
| `/api/v1/forecasts/*`, `/api/v1/advisor/*` | `401` | `R, Execute` | `R, Execute` | `R, Execute` |
| `/api/v1/scenarios/*` | `401` | `C, R, D (own)` | `C, R, D (own)` | `C, R, D (all)` |
| `/api/v1/anomalies` (List / Read) | `401` | `R` | `R` | `R` |
| `/api/v1/anomalies/scan`, `PATCH /anomalies/{id}` | `401` | `403 Forbidden` | `Execute, U` | `Execute, U` |
| `/api/v1/reports` (Read & Export MD/HTML-PDF) | `401` | `R, Export` | `C, R, U, D` | `C, R, U, D` |
| `POST /api/v1/reports/import-csv` | `401` | `403 Forbidden` | `C (Import)` | `C (Import)` |
| `/api/v1/search` (4-Entity Global Search, `DEMO-03`) | `401` | `R` | `R` | `R` |
| **`/api/v1/admin/*` & `/admin` Route (`DEMO-04`)** | `401 -> /login` | **`403 Forbidden`** | **`403 Forbidden`** | **`C, R, U, D + Reset`** |

## Seeded Quick-Login Demo Accounts (`demo-seed-ops` Contract)

Local-only demo credentials pre-seeded by `backend/app/db/seed.py` and exposed as 1-click Quick Demo Login buttons on `/login`:

| Role | Email | Password | Full Name | Demo Verification Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `executive` | `ceo@stratos.local` | `StratOS2026!` | Elena Vance (CEO) | Executive KPIs, Forecasts, What-If, Advisor + verify `/admin` returns `403` |
| `analyst` | `analyst@stratos.local` | `StratOS2026!` | Timur Kassymov (Lead Analyst) | Anomaly scan/triage, CSV import, Reports + verify `/admin` returns `403` |
| `admin` | `admin@stratos.local` | `StratOS2026!` | Daniel Kim (System Admin) | Full Admin Panel CRUD (Users, Companies, Macro/Thresholds, Audit Log, DB Reset) |
