# Presentation & Live Demo Traceability Map (`40 Points`) — StratOS

- **Exam Format:** Offline Project Presentation (180 min session, **English language**, ID required)
- **Purpose:** Maps all 7 mandatory slides (`15 pts`) and 4 live demo blocks (`25 pts`) directly to verified StratOS artifacts.

## Part 1: Mandatory 7 Presentation Slides (`15 Points`)

| Slide # | Rubric ID | Mandatory Slide Title | Source Artifact in Repo | Key Slide Content Summary |
| :---: | :--- | :--- | :--- | :--- |
| **1** | `PRES-01` | **Project Topic** | [PRD.md](../specs/PRD.md) §1 | **StratOS** — AI-Augmented Executive & Decision Support System (ESS/DSS) |
| **2** | `PRES-02` | **Aim of the Project** | [PRD.md](../specs/PRD.md) §1 | Unified offline-capable ESS/DSS combining financial drill-down, FRED macro context, ML forecasting, anomaly triage, What-If simulation, and decision advisory |
| **3** | `PRES-03` | **Objectives** (`5` items) | [PRD.md](../specs/PRD.md) §2 | `OBJ-1` KPI/Drill-down, `OBJ-2` FRED+ML+Anomalies, `OBJ-3` What-If+Advisor, `OBJ-4` 4-Entity Search+RBAC Admin, `OBJ-5` EN/RU Parity |
| **4** | `PRES-04` | **Competitive Analysis** (`3` competitors) | [PRD.md](../specs/PRD.md) §3 | Feature matrix comparing **Tableau**, **Microsoft Power BI**, and **Anaplan** vs **StratOS** |
| **5** | `PRES-05` | **SWOT Analysis** | [PRD.md](../specs/PRD.md) §4 | 4-quadrant matrix grounded in offline SQLite/ML architecture and SME market positioning |
| **6** | `PRES-06` | **Use-Case Diagram** | [USE_CASE_DIAGRAM.md](../architecture/USE_CASE_DIAGRAM.md) | 3 actors (`executive`, `analyst`, `admin`) × 11 use cases |
| **7** | `PRES-07` | **ER Diagram** | [ER_DIAGRAM.md](../architecture/ER_DIAGRAM.md) | 11 relational tables with explicit `PK` and `FK` annotations synced to SQLAlchemy |

## Part 2: Live Offline Demo Runbook (`25 Points`)

| Step | Rubric ID | Weight | Live Screen Walkthrough | Seed Account / Input |
| :---: | :--- | :---: | :--- | :--- |
| **D1** | `DEMO-02` | **5 pts** | Click `EN <-> RU` language switcher on `/login` and inside AppShell; verify full translation persistence across reload. | Quick Login -> `ceo@stratos.local` |
| **D2** | `DEMO-01` | **10 pts** | Walk through KPI Dashboard + Region/Product drill-down -> Competitor & FRED Macro Overlay -> `scikit-learn` ML Forecast (`MAPE`/`R2`) -> What-If Scenario Simulator -> 1-click Executive Decision Brief (offline engine) -> Analyst Anomaly Triage & CSV Import + Report Export. | `ceo@stratos.local` -> `analyst@stratos.local` |
| **D3** | `DEMO-03` | **5 pts** | Open global search (`/search`), query `"Apex"`, `"margin"`, `"Recession"`, or `"Q4"` and filter across `Companies`, `Anomalies`, `Scenarios`, and `Reports`. | Any logged-in role |
| **D4** | `DEMO-04` | **5 pts** | Show `403` / Access Denied when `analyst@stratos.local` hits `/admin`; switch to `admin@stratos.local` via 1-click demo login and perform CRUD on Users/Companies/Thresholds + inspect Audit Log + test 1-click Demo DB Reset. | `analyst@stratos.local` -> `admin@stratos.local` |

## Pre-Defense Offline Checklist

- [ ] Disconnect Wi-Fi and confirm `make seed-reset` + `make dev` boots cleanly offline (`0` external requests required).
- [ ] Run Playwright E2E smoke test (`WP-05`) verifying `0` console errors and `0` HTTP `5xx` responses.
- [ ] Export presentation slides to local **PDF + PPTX** backups.
