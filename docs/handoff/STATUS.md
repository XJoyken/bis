# Project Milestone Status (Main Baseline Only)

> **Conflict-Prevention Rule:** Update this file **ONLY** on milestone transitions. Keep **<= 60 lines**.

## Snapshot

- **Current Phase:** `M5 — Defense Ready (All 11 Features Verified Offline)`
- **Project Topic (`PRES-01`):** `StratOS — ML-Driven Executive & Decision Support System (ESS/DSS)`
- **Tech Stack (`ADR-002`, `ADR-005`, `ADR-006`):** `FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL 16 (psycopg3, TIMESTAMPTZ) + scikit-learn (uv) | React 19 + TS + Vite (code-split) + Tailwind + Recharts (npm)`
- **Rollback Baseline:** Tag `v1.0-sqlite-stable` (immutable pre-PostgreSQL SQLite fallback)
- **Supported Locales (`DEMO-02`):** `en, ru` (`frontend/locales/{en,ru}/*.json`, 10 namespaces, **841 keys in 100% parity + localized API errors**)
- **Verified Rubric Score:** `40 / 40 pts` (`Presentation: 15/15`, `Live Demo: 25/25`)

## Milestone Checklist

- [x] **M0:** Workspace, Git hooks, CI pipeline, and exam rubric docs initialized
- [x] **M1:** StratOS topic locked; `PRD.md`, `ER_DIAGRAM.md` (11 entities, 16 FKs), `USE_CASE_DIAGRAM.md` (3 actors, 17 UCs), `RBAC_MATRIX.md`, `DECISIONS.md` moved to `ACTIVE`
- [x] **M2:** Phase 1 Foundation (`PR #2` — backend + frontend scaffold, 11 ORM models, FRED CSV, `seed.py`, Auth/RBAC, AppShell, modular i18n, CI)
- [x] **M3:** Parallel Work Packages `WP-01` (`PR #3`), `WP-02` (`PR #4`), `WP-03` (`PR #6`) — KPI Drill-Down, Competitors/FRED, Anomalies, Reports/CSV, ML Forecasts, What-If, Decision Advisor
- [x] **M4:** Work Package `WP-04` (`PR #5`) — 4-Entity Global Search (`DEMO-03`) & 4-Tab RBAC Admin Panel CRUD + 1-Click DB Reset (`DEMO-04`)
- [x] **M5:** Work Package `WP-05` (`PR #7`) + Defense Polish — Alembic migrations & `TIMESTAMPTZ`, grouped deep-link search, report RBAC, AlertThresholds CRUD, localized API errors, code-split bundle, sequential advisor fallback chain, runtime demo-login toggle, `74/74` isolated `pytest`, `7/7` Playwright E2E (`0` console/5xx errors), clean 8-slide `.pptx`/`.pdf` deck & Q&A guide

## Exam Day Commands

1. Boot PostgreSQL 16 & reset deterministic demo data: `make db-up && make seed-reset`
2. Verify all gates offline: `python3 scripts/verify.py && make e2e`
3. Launch local demo (`:8000` + `:5173`): `make dev`
