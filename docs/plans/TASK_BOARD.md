# StratOS Work Package Task Board

Role-agnostic, conflict-free execution board for Phase 2 (`WP-01..WP-04`) and Phase 3 (`WP-05`). Any team member can pick any `READY` package whose dependencies are merged into `main`.

## Dependency Graph

```mermaid
flowchart LR
    P1["Phase 1: Foundation (Auth, 11 ORM Models, Seed, Shell, CI)"]
    WP1["WP-01: KPI Dashboard & Competitors"]
    WP2["WP-02: Anomalies, Reports & CSV Import"]
    WP3["WP-03: ML Forecasts, What-If & Advisor"]
    WP4["WP-04: Global Search & Admin RBAC"]
    WP5["WP-05: Playwright E2E & Presentation Pack"]

    P1 --> WP1
    P1 --> WP2
    P1 --> WP3
    P1 --> WP4
    WP1 --> WP5
    WP2 --> WP5
    WP3 --> WP5
    WP4 --> WP5
```

## Work Packages Matrix

| Package | Branch Name | Depends On | Parallel With | Rubric Gates | Spec File | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **Phase 1** | `feat/phase1-stratos-foundation` | — | — | `PRES-01..07`, Auth/i18n/Seed foundation | [STATUS.md](../handoff/STATUS.md) | `IN_PROGRESS` |
| **WP-01** | `feat/dashboard-and-competitors` | `Phase 1` | `WP-02`, `WP-03`, `WP-04` | `DEMO-01` (F-02, F-03), `DEMO-02` | [WP-01-dashboard-competitors.md](WP-01-dashboard-competitors.md) | `READY AFTER P1` |
| **WP-02** | `feat/anomalies-and-reports-csv` | `Phase 1` | `WP-01`, `WP-03`, `WP-04` | `DEMO-01` (F-04, F-08), `DEMO-02` | [WP-02-anomalies-reports-csv.md](WP-02-anomalies-reports-csv.md) | `READY AFTER P1` |
| **WP-03** | `feat/ml-forecast-scenarios-advisor` | `Phase 1` | `WP-01`, `WP-02`, `WP-04` | `DEMO-01` (F-05, F-06, F-07), `DEMO-02` | [WP-03-ml-scenarios-advisor.md](WP-03-ml-scenarios-advisor.md) | `READY AFTER P1` |
| **WP-04** | `feat/global-search-and-admin-rbac` | `Phase 1` | `WP-01`, `WP-02`, `WP-03` | `DEMO-03` (5 pts), `DEMO-04` (5 pts), `DEMO-02` | [WP-04-search-admin-rbac.md](WP-04-search-admin-rbac.md) | `READY AFTER P1` |
| **WP-05** | `chore/e2e-demo-and-slides` | `WP-01..WP-04` | — | Full `40 / 40` verification & slides | [WP-05-e2e-slides.md](WP-05-e2e-slides.md) | `BLOCKED BY WP-01..04` |

## Zero-Conflict Team Rules

1. **Whitelist-Only Edits:** Touch ONLY the files listed under **Allowed Files** in your `WP-0X` spec.
2. **Never Edit Shared Plumbing in Phase 2:** `backend/app/models/entities.py`, `backend/app/api/v1/router.py`, `frontend/src/App.tsx`, `frontend/src/components/layout/*`, and `frontend/locales/{en,ru}/common.json` are pre-wired in Phase 1 and frozen during `WP-01..WP-04`.
3. **Isolated Locales:** Each WP edits ONLY its assigned modular JSON files under `frontend/locales/en/<module>.json` and `frontend/locales/ru/<module>.json`.
4. **Ship Independently:** Once `python3 scripts/verify.py` passes, open a PR via `gh pr create` and squash-merge after `CI / verify` passes (`0` mandatory approvals).
