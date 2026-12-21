# StratOS — Executive & Decision Support System (ESS/DSS)

Multi-company financial analytics, macroeconomic trend overlay, machine-learning forecasting, anomaly risk triage, What-If scenario simulation, and grounded decision advisory platform (`Basics of Information Systems` final project).

Repository: `https://github.com/XJoyken/bis.git`

## Prerequisites (macOS & Fedora Linux)

- **Python 3.12+** (`uv`) and **Node.js 20+** (`npm`)
- **Portable Container CLI (PostgreSQL 16):**
  - **macOS:** OrbStack CLI (`brew install orbstack && orb start`) or Docker CLI (`docker compose`)
  - **Fedora Linux:** Docker Engine (`sudo dnf install -y docker-cli docker-compose-plugin`) or Podman (`sudo dnf install -y podman podman-compose`)

## Quickstart (macOS & Fedora Linux)

```bash
git clone https://github.com/XJoyken/bis.git
cd bis
python3 scripts/onboard.py
make install
make db-up
make seed-reset
make dev
```

Stop the local PostgreSQL container cleanly when done (preserving the `stratos_pgdata` volume):

```bash
make db-down
```

- **Backend API:** `http://127.0.0.1:8000` (OpenAPI docs at `/docs`)
- **Frontend Web App:** `http://127.0.0.1:5173`
- **Database:** PostgreSQL 16 (`postgres:16-alpine`) bound to `127.0.0.1:5432` (`stratos` & `stratos_test`)
- **Quick Demo Accounts (1-click buttons on `/login`, password `StratOS2026!`):**
  - Executive: `ceo@stratos.local`
  - Financial Analyst: `analyst@stratos.local`
  - System Administrator: `admin@stratos.local`

## Repository Layout

- **`backend/`** — Python 3.12 (`uv`), FastAPI, SQLAlchemy 2.0, PostgreSQL 16 (`postgresql+psycopg`, native foreign keys via `docker-compose.yml`), bundled FRED macro CSV (2021–2026), `pandas`, `numpy`, `scikit-learn`.
- **`frontend/`** — React 19, TypeScript, Vite (`npm`), Tailwind CSS, Recharts, TanStack Query, React Router, and modular bilingual dictionaries (`frontend/locales/{en,ru}/*.json`).
- **[docs/plans/TASK_BOARD.md](docs/plans/TASK_BOARD.md)** — Independent Phase 2 Work Packages (`WP-01`..`WP-05`) with strict zero-conflict file boundaries.
- **[docs/exam/RUBRIC_CHECKLIST.md](docs/exam/RUBRIC_CHECKLIST.md)** — 40-point defense checklist (`PRES-01..07`, `DEMO-01..04`).
- **[docs/architecture/ER_DIAGRAM.md](docs/architecture/ER_DIAGRAM.md)** & **[docs/architecture/USE_CASE_DIAGRAM.md](docs/architecture/USE_CASE_DIAGRAM.md)** — Active 11-entity ER and 3-actor/11-use-case Mermaid diagrams.

## Common Commands

| Command | Purpose |
| :--- | :--- |
| `make install` | Sync Python (`uv`) and Node (`npm`) dependencies |
| `make db-up` | Start containerized PostgreSQL 16 (`127.0.0.1:5432`) and wait until healthy |
| `make db-down` | Stop the local PostgreSQL 16 container (retains named volume `stratos_pgdata`) |
| `make seed-reset` | Deterministically truncate & seed 6 years of multi-company + FRED data |
| `make dev` | Start local FastAPI (`:8000`) and Vite (`:5173`) servers together |
| `python3 scripts/verify.py` | Run all secret, path-case, i18n parity, link, `ruff`, `pytest`, `tsc`, `eslint`, and `vite build` checks |

## Rollback Baseline (Legacy SQLite)

The pre-PostgreSQL SQLite baseline is preserved under the immutable Git tag `v1.0-sqlite-stable` for container-free fallback if needed:

```bash
git checkout v1.0-sqlite-stable
```

See **[CONTRIBUTING.md](CONTRIBUTING.md)** for team branching and pull request workflow.
