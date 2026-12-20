# Use-Case Diagram (`PRES-06`) — StratOS

- **Document Status:** `ACTIVE`
- **Exam Invariant:** **3 distinct actors** (`ACT_*`) and **11 use cases** (`UC_*`), rendered in valid Mermaid `flowchart LR` syntax.

## Mermaid Use-Case Diagram

```mermaid
flowchart LR
    subgraph Actors["Actors (3 Roles)"]
        ACT_EXECUTIVE["Executive (CEO / Decision-Maker)"]
        ACT_ANALYST["Financial / Business Analyst"]
        ACT_ADMIN["System Administrator"]
    end

    subgraph System["StratOS ESS/DSS Boundary (11 Use Cases)"]
        UC_AUTH_PROFILE(["UC-01: Authenticate, Quick Demo Login & Edit Profile"])
        UC_SWITCH_LANG(["UC-02: Switch UI Language (EN / RU)"])
        UC_KPI_DRILLDOWN(["UC-03: Monitor Executive KPIs & Multi-Level Drill-Down"])
        UC_COMPETITOR_MACRO(["UC-04: Compare Competitors & FRED Macro Trends"])
        UC_ANOMALY_TRIAGE(["UC-05: Detect Anomalies & Triage Business Risks"])
        UC_ML_FORECAST(["UC-06: Run ML Financial & Market Share Forecasts"])
        UC_WHATIF_SCENARIO(["UC-07: Simulate, Save & Compare What-If Scenarios"])
        UC_DECISION_ADVISOR(["UC-08: Request Executive Decision Brief & Grounded Q&A"])
        UC_REPORTS_CSV(["UC-09: Author/Export Strategic Reports & Import CSV Data"])
        UC_GLOBAL_SEARCH(["UC-10: Search Across 4 Entity Types"])
        UC_ADMIN_CRUD(["UC-11: Administer Users, Companies, Macro/Thresholds & Reset DB"])
    end

    ACT_EXECUTIVE --> UC_AUTH_PROFILE
    ACT_EXECUTIVE --> UC_SWITCH_LANG
    ACT_EXECUTIVE --> UC_KPI_DRILLDOWN
    ACT_EXECUTIVE --> UC_COMPETITOR_MACRO
    ACT_EXECUTIVE --> UC_ML_FORECAST
    ACT_EXECUTIVE --> UC_WHATIF_SCENARIO
    ACT_EXECUTIVE --> UC_DECISION_ADVISOR
    ACT_EXECUTIVE --> UC_GLOBAL_SEARCH

    ACT_ANALYST --> UC_AUTH_PROFILE
    ACT_ANALYST --> UC_SWITCH_LANG
    ACT_ANALYST --> UC_KPI_DRILLDOWN
    ACT_ANALYST --> UC_COMPETITOR_MACRO
    ACT_ANALYST --> UC_ANOMALY_TRIAGE
    ACT_ANALYST --> UC_ML_FORECAST
    ACT_ANALYST --> UC_WHATIF_SCENARIO
    ACT_ANALYST --> UC_DECISION_ADVISOR
    ACT_ANALYST --> UC_REPORTS_CSV
    ACT_ANALYST --> UC_GLOBAL_SEARCH

    ACT_ADMIN --> UC_AUTH_PROFILE
    ACT_ADMIN --> UC_SWITCH_LANG
    ACT_ADMIN --> UC_ANOMALY_TRIAGE
    ACT_ADMIN --> UC_REPORTS_CSV
    ACT_ADMIN --> UC_GLOBAL_SEARCH
    ACT_ADMIN --> UC_ADMIN_CRUD
```

## Actor-to-Use-Case Traceability

| Node ID | Type | Label | Rubric Mapping |
| :--- | :--- | :--- | :--- |
| `ACT_EXECUTIVE` | Actor | Executive (`executive`) | `PRES-06`, `DEMO-01`, `DEMO-04` |
| `ACT_ANALYST` | Actor | Analyst (`analyst`) | `PRES-06`, `DEMO-01`, `DEMO-04` |
| `ACT_ADMIN` | Actor | System Administrator (`admin`) | `PRES-06`, `DEMO-04` |
| `UC_AUTH_PROFILE` | Use Case | Auth, Quick Demo Login & Profile | `DEMO-01` |
| `UC_SWITCH_LANG` | Use Case | Bilingual UI Switcher (`EN` / `RU`) | `DEMO-02` |
| `UC_KPI_DRILLDOWN` | Use Case | KPI Dashboard, Plan vs Actual & Drill-Down | `DEMO-01` |
| `UC_COMPETITOR_MACRO` | Use Case | Competitor Benchmarks & FRED Macro Overlay | `DEMO-01` |
| `UC_ANOMALY_TRIAGE` | Use Case | ML Anomaly Detection & Risk Triage | `DEMO-01` |
| `UC_ML_FORECAST` | Use Case | `scikit-learn` Forecasting Engine | `DEMO-01` |
| `UC_WHATIF_SCENARIO` | Use Case | Interactive What-If Scenario Simulator | `DEMO-01` |
| `UC_DECISION_ADVISOR` | Use Case | Executive Decision Brief & Grounded Q&A | `DEMO-01` |
| `UC_REPORTS_CSV` | Use Case | Analytical Reports Export & CSV Ingestion | `DEMO-01` |
| `UC_GLOBAL_SEARCH` | Use Case | Global Search (Companies, Anomalies, Scenarios, Reports) | `DEMO-03` |
| `UC_ADMIN_CRUD` | Use Case | Admin Panel CRUD, Audit Log & Demo DB Reset | `DEMO-04` |
