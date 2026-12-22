# Use-Case Diagram (`PRES-06`) — StratOS

- **Document Status:** `ACTIVE`
- **Exam Invariant:** **3 distinct actors** (`ACT_*`) and **17 use cases** (`UC_*`) organized across 3 role-based access tiers (`Shared`, `Analyst + Admin`, `Admin Only`), rendered in valid Mermaid `flowchart LR` syntax and synchronized 1-to-1 with Slide 6 of `StratOS_Defense_Presentation.pptx` and [RBAC_MATRIX.md](RBAC_MATRIX.md).

## Mermaid Use-Case Diagram

```mermaid
flowchart LR
    subgraph Actors["Actors (3 Roles)"]
        ACT_EXECUTIVE["Executive (Published Reports & Strategic Analytics)"]
        ACT_ANALYST["Financial Analyst (Analytics & Restricted Writes)"]
        ACT_ADMIN["System Administrator (All Access Tiers)"]
    end

    subgraph System["StratOS ESS/DSS System Boundary (17 Use Cases)"]
        subgraph Shared["Shared • All Three Roles"]
            UC_SIGN_IN(["UC-01: Sign in (including demo)"])
            UC_PROFILE_LANG(["UC-02: View/edit profile & change language (EN / RU)"])
            UC_KPI_DRILLDOWN(["UC-03: View KPIs, plan vs actual & drilldowns"])
            UC_COMPETITOR_MACRO(["UC-04: Compare companies / macro overlays"])
            UC_VIEW_ANOMALIES(["UC-05: View anomalies"])
            UC_ML_FORECAST(["UC-06: Run / view financial forecasts"])
            UC_WHATIF_SCENARIO(["UC-07: Simulate / save what-if scenarios"])
            UC_DECISION_ADVISOR(["UC-08: Request briefs / ask advisor"])
            UC_READ_EXPORT_REPORTS(["UC-09: Read / export reports (Markdown / HTML)"])
            UC_GLOBAL_SEARCH(["UC-10: Global search (4 domains)"])
        end

        subgraph RestrictedWrites["Restricted Write Actions • Analyst + Admin"]
            UC_ANOMALY_SCAN_TRIAGE(["UC-11: Run anomaly scans / triage alerts"])
            UC_CSV_IMPORT(["UC-12: Import financial CSV files"])
            UC_MANAGE_REPORTS(["UC-13: Create / update / delete reports"])
        end

        subgraph AdminOnly["System Administration • Admin Only"]
            UC_ADMIN_CORE(["UC-14: Manage users, companies & macro indicators"])
            UC_ADMIN_THRESHOLDS(["UC-15: Configure alert thresholds"])
            UC_ADMIN_AUDIT(["UC-16: View audit logs"])
            UC_ADMIN_RESET(["UC-17: Reset demo database"])
        end
    end

    ACT_EXECUTIVE --> Shared
    ACT_ANALYST --> Shared
    ACT_ANALYST --> RestrictedWrites
    ACT_ADMIN --> Shared
    ACT_ADMIN --> RestrictedWrites
    ACT_ADMIN --> AdminOnly
```

> **Ownership & Visibility Rules:** Associations apply to every use case in the connected tier (equivalent to UML actor generalization `Admin -> Analyst -> Executive`). Search covers `companies`, `anomalies`, `scenarios`, and `reports`. Scenario delete: Executive/Analyst own; Admin any. Report delete: Analyst own; Admin any. Executive report visibility/export: `published` only.

## Actor-to-Use-Case Traceability

| Node ID | Type | Label | Rubric Mapping |
| :--- | :--- | :--- | :--- |
| `ACT_EXECUTIVE` | Actor | Executive (`executive`) | `PRES-06`, `DEMO-01`, `DEMO-04` |
| `ACT_ANALYST` | Actor | Financial Analyst (`analyst`) | `PRES-06`, `DEMO-01`, `DEMO-04` |
| `ACT_ADMIN` | Actor | System Administrator (`admin`) | `PRES-06`, `DEMO-04` |
| `UC_SIGN_IN` | Use Case | Sign in (password & 1-click demo login) | `DEMO-01` |
| `UC_PROFILE_LANG` | Use Case | View/edit profile & bilingual UI switcher (`EN` / `RU`) | `DEMO-01`, `DEMO-02` |
| `UC_KPI_DRILLDOWN` | Use Case | KPI Dashboard, Plan vs Actual & Multi-Level Drill-Down | `DEMO-01` |
| `UC_COMPETITOR_MACRO` | Use Case | Competitor Benchmarks & FRED Macro Overlay | `DEMO-01` |
| `UC_VIEW_ANOMALIES` | Use Case | View Detected Business Anomalies | `DEMO-01` |
| `UC_ML_FORECAST` | Use Case | `scikit-learn` Forecasting Engine (`MAPE`, `MAE`, `R2`) | `DEMO-01` |
| `UC_WHATIF_SCENARIO` | Use Case | Interactive What-If Scenario Simulator & Comparison | `DEMO-01` |
| `UC_DECISION_ADVISOR` | Use Case | Executive Decision Brief & Grounded Q&A | `DEMO-01` |
| `UC_READ_EXPORT_REPORTS` | Use Case | Read & Export Strategic Reports (Markdown / HTML) | `DEMO-01` |
| `UC_GLOBAL_SEARCH` | Use Case | Global Search (Companies, Anomalies, Scenarios, Reports) | `DEMO-03` |
| `UC_ANOMALY_SCAN_TRIAGE` | Use Case | Run ML Anomaly Scans & Triage Risk Alerts | `DEMO-01` |
| `UC_CSV_IMPORT` | Use Case | Import Validated Financial CSV Files | `DEMO-01` |
| `UC_MANAGE_REPORTS` | Use Case | Create, Update & Author-Owned Delete Reports | `DEMO-01` |
| `UC_ADMIN_CORE` | Use Case | Admin CRUD for Users, Companies & Macro Indicators | `DEMO-04` |
| `UC_ADMIN_THRESHOLDS` | Use Case | Admin CRUD for Global & Per-Company Alert Thresholds | `DEMO-04` |
| `UC_ADMIN_AUDIT` | Use Case | View Security & Mutation Audit Logs | `DEMO-04` |
| `UC_ADMIN_RESET` | Use Case | 1-Click Deterministic Demo Database Reset | `DEMO-04` |
