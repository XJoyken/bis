# StratOS — Executive & Decision Support System (ESS/DSS)

Multi-company financial analytics, macroeconomic trend overlay, machine-learning forecasting, anomaly risk triage, What-If scenario simulation, and grounded decision advisory platform (`Basics of Information Systems` final project).

Repository: `https://github.com/XJoyken/bis.git`

## Quickstart (macOS & Fedora Linux — No Docker Required)

```bash
git clone https://github.com/XJoyken/bis.git
cd bis
python3 scripts/onboard.py
make install
make seed-reset
make dev
```

- **Backend API:** `http://127.0.0.1:8000` (OpenAPI docs at `/docs`)
- **Frontend Web App:** `http://127.0.0.1:5173`
- **Quick Demo Accounts (1-click buttons on `/login`, password `StratOS2026!`):**
  - Executive: `ceo@stratos.local`
  - Financial Analyst: `analyst@stratos.local`
  - System Administrator: `admin@stratos.local`

## Repository Layout

- **`backend/`** — Python 3.12 (`uv`), FastAPI, SQLAlchemy 2.0, SQLite (`PRAGMA foreign_keys=ON`), bundled FRED macro CSV (2021–2026), `pandas`, `numpy`, `scikit-learn`.
- **`frontend/`** — React 19, TypeScript, Vite (`npm`), Tailwind CSS, Recharts, TanStack Query, React Router, and modular bilingual dictionaries (`frontend/locales/{en,ru}/*.json`).
- **[docs/plans/TASK_BOARD.md](docs/plans/TASK_BOARD.md)** — Independent Phase 2 Work Packages (`WP-01`..`WP-05`) with strict zero-conflict file boundaries.
- **[docs/exam/RUBRIC_CHECKLIST.md](docs/exam/RUBRIC_CHECKLIST.md)** — 40-point defense checklist (`PRES-01..07`, `DEMO-01..04`).
- **[docs/architecture/ER_DIAGRAM.md](docs/architecture/ER_DIAGRAM.md)** & **[docs/architecture/USE_CASE_DIAGRAM.md](docs/architecture/USE_CASE_DIAGRAM.md)** — Active 11-entity ER and 3-actor/11-use-case Mermaid diagrams.

## Common Commands

| Command | Purpose |
| :--- | :--- |
| `make install` | Sync Python (`uv`) and Node (`npm`) dependencies |
| `make seed-reset` | Deterministically reset & seed 6 years of multi-company + FRED data |
| `make dev` | Start local FastAPI (`:8000`) and Vite (`:5173`) servers together |
| `python3 scripts/verify.py` | Run all secret, path-case, i18n parity, link, `ruff`, `pytest`, `tsc`, `eslint`, and `vite build` checks |

See **[CONTRIBUTING.md](CONTRIBUTING.md)** for team branching and pull request workflow.
