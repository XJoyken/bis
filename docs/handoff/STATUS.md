# Project Milestone Status (Main Baseline Only)

> **Conflict-Prevention Rule:** Update this file **ONLY** on milestone transitions. Track parallel branch WIP in [docs/plans/TASK_BOARD.md](../plans/TASK_BOARD.md) and `docs/plans/WP-0X*.md`. Keep **<= 60 lines**.

## Snapshot

- **Current Phase:** `M2 — StratOS Phase 1 Foundation Ready (WP-01..WP-04 Unblocked)`
- **Project Topic (`PRES-01`):** `StratOS — Executive & Decision Support System (ESS/DSS)`
- **Tech Stack (`ADR-002`):** `FastAPI + SQLAlchemy 2.0 + SQLite + scikit-learn (uv) | React 19 + TS + Vite + Tailwind + Recharts (npm)`
- **Supported Locales (`DEMO-02`):** `en, ru` (`frontend/locales/{en,ru}/*.json`, 10 isolated namespaces)
- **Verified Rubric Score:** `15 / 40 pts` (`Presentation Docs Active: 15/15`, `Live Demo: Foundation ready -> WP-01..05`)

## Milestone Checklist

- [x] **M0:** Workspace, Git hooks, CI pipeline, and exam rubric docs initialized
- [x] **M1:** StratOS topic locked; `PRD.md`, `ER_DIAGRAM.md` (11 entities), `USE_CASE_DIAGRAM.md` (3 actors, 11 UCs), `RBAC_MATRIX.md`, `DECISIONS.md` moved to `ACTIVE`
- [x] **M2:** Phase 1 Foundation (`backend/` + `frontend/` scaffold, 11 ORM models, FRED CSV, idempotent `seed.py`, Auth/RBAC + 1-click Demo Login, AppShell, modular i18n, `verify_app.py`, `WP-01..05` specs)
- [ ] **M3:** Parallel Work Packages `WP-01` (Dashboard/Competitors), `WP-02` (Anomalies/Reports/CSV), `WP-03` (ML Forecast/What-If/Advisor)
- [ ] **M4:** Work Package `WP-04` (4-Entity Global Search + Admin Panel CRUD & RBAC)
- [ ] **M5:** Work Package `WP-05` (Playwright offline E2E smoke test, `40/40` rubric audit, slide deck export)

## Next Milestone Action

1. Pick any free package from [docs/plans/TASK_BOARD.md](../plans/TASK_BOARD.md): `WP-01`, `WP-02`, `WP-03`, or `WP-04` (all 4 can execute in parallel with zero overlapping files).
