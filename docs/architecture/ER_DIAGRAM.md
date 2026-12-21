# Entity-Relationship Diagram (`PRES-07`) — StratOS

- **Document Status:** `ACTIVE`
- **Database Engine:** PostgreSQL 16 (`postgres:16-alpine`, `psycopg[binary]`, SQLAlchemy 2.0) with native foreign key constraints (`SERIAL` PKs, `ON DELETE CASCADE` / `RESTRICT` / `SET NULL`).
- **Exam Invariant:** **11 normalized entities** (exceeds minimum 5) with explicit **`PK`**, **`FK`**, and **`UK`** annotations, 100% synchronized with `backend/app/models/entities.py`.

## Mermaid ER Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigns"
    COMPANIES ||--o{ FINANCIAL_RECORDS : "reports"
    USERS ||--o{ FINANCIAL_RECORDS : "imports"
    COMPANIES ||--o{ ALERT_THRESHOLDS : "configures"
    USERS ||--o{ ALERT_THRESHOLDS : "updates"
    COMPANIES ||--o{ ANOMALIES : "exhibits"
    FINANCIAL_RECORDS ||--o{ ANOMALIES : "triggers"
    USERS ||--o{ ANOMALIES : "investigates"
    COMPANIES ||--o{ FORECAST_RUNS : "forecasts"
    USERS ||--o{ FORECAST_RUNS : "executes"
    COMPANIES ||--o{ SCENARIOS : "simulates"
    USERS ||--o{ SCENARIOS : "creates"
    COMPANIES ||--o{ REPORTS : "documents"
    SCENARIOS ||--o{ REPORTS : "informs"
    USERS ||--o{ REPORTS : "authors"
    USERS ||--o{ AUDIT_LOGS : "records"

    ROLES {
        int id PK
        string code UK
        string name
        string description
    }

    USERS {
        int id PK
        int role_id FK
        string email UK
        string password_hash
        string full_name
        string department
        string preferred_locale
        bool is_active
        timestamp created_at
    }

    COMPANIES {
        int id PK
        string slug UK
        string name
        string ticker
        string sector
        string headquarters
        bool is_primary
        string brand_color
        timestamp created_at
    }

    FINANCIAL_RECORDS {
        int id PK
        int company_id FK
        int imported_by_id FK
        date period_date
        string region
        string product_line
        float revenue_actual
        float revenue_plan
        float cogs
        float opex
        float ebitda
        float net_profit_actual
        float net_profit_plan
        float operating_cash_flow
        int sales_volume
        float market_share_pct
        timestamp created_at
    }

    MACRO_INDICATORS {
        int id PK
        date period_date
        string series_code
        string indicator_name
        float value
        string unit
        string source
    }

    ALERT_THRESHOLDS {
        int id PK
        int company_id FK
        int updated_by_id FK
        string metric_key
        float warn_value
        float critical_value
        timestamp updated_at
    }

    ANOMALIES {
        int id PK
        int company_id FK
        int financial_record_id FK
        int assigned_to_id FK
        date period_date
        string region
        string product_line
        string metric_name
        float actual_value
        float expected_value
        float anomaly_score
        string detection_method
        string severity
        string status
        string title
        string summary
        string resolution_notes
        timestamp detected_at
        timestamp updated_at
    }

    FORECAST_RUNS {
        int id PK
        int company_id FK
        int created_by_id FK
        string target_metric
        string model_name
        int horizon_months
        float mape
        float mae
        float r2_score
        text feature_importances_json
        text predictions_json
        timestamp created_at
    }

    SCENARIOS {
        int id PK
        int company_id FK
        int created_by_id FK
        string name
        string description
        int horizon_months
        float price_change_pct
        float marketing_change_pct
        float cost_efficiency_pct
        float rate_shock_bps
        float inflation_shock_pct
        float competitor_aggression_pct
        text baseline_totals_json
        text projected_totals_json
        string breakeven_risk_level
        timestamp created_at
        timestamp updated_at
    }

    REPORTS {
        int id PK
        int company_id FK
        int scenario_id FK
        int author_id FK
        string title
        string executive_summary
        text content_markdown
        string status
        timestamp created_at
        timestamp updated_at
    }

    AUDIT_LOGS {
        int id PK
        int actor_id FK
        string action
        string entity_type
        string entity_id
        text details_json
        timestamp created_at
    }
```

## Entity & Key Inventory

| # | Table | PK | Foreign Keys (`FK`) | Searchable (`DEMO-03`) | Admin CRUD (`DEMO-04`) |
| :---: | :--- | :--- | :--- | :---: | :---: |
| 1 | `roles` | `id` | — | No | Read |
| 2 | `users` | `id` | `role_id -> roles.id` | No | Full CRUD |
| 3 | `companies` | `id` | — | **Yes** | Full CRUD |
| 4 | `financial_records` | `id` | `company_id -> companies.id`, `imported_by_id -> users.id` | No | Via CSV/Reset |
| 5 | `macro_indicators` | `id` | — | No | Full CRUD |
| 6 | `alert_thresholds` | `id` | `company_id -> companies.id`, `updated_by_id -> users.id` | No | Read/Update |
| 7 | `anomalies` | `id` | `company_id -> companies.id`, `financial_record_id -> financial_records.id`, `assigned_to_id -> users.id` | **Yes** | Triage/Reset |
| 8 | `forecast_runs` | `id` | `company_id -> companies.id`, `created_by_id -> users.id` | No | Read/Reset |
| 9 | `scenarios` | `id` | `company_id -> companies.id`, `created_by_id -> users.id` | **Yes** | Read/Delete |
| 10 | `reports` | `id` | `company_id -> companies.id`, `scenario_id -> scenarios.id`, `author_id -> users.id` | **Yes** | Read/Delete |
| 11 | `audit_logs` | `id` | `actor_id -> users.id` | No | Read + Reset |

## PostgreSQL 16 Storage & Integrity Notes

- **Native Foreign Key Constraints:** All 11 tables use PostgreSQL `SERIAL` primary keys and database-enforced foreign keys (`ON DELETE CASCADE`, `ON DELETE RESTRICT`, and `ON DELETE SET NULL` matching `backend/app/models/entities.py`).
- **Unicode & Cyrillic Search:** Initialized with `--locale-provider=icu` (`UTF-8`) so bilingual `en`/`ru` `ILIKE` queries across `companies`, `anomalies`, `scenarios`, and `reports` behave consistently across macOS and Linux.
- **Deterministic Reset:** Admin 1-click DB reset and `make seed-reset` clear all tables cleanly via `TRUNCATE ... RESTART IDENTITY CASCADE` before re-seeding the 2021–2026 financial records and bundled FRED macro series.
