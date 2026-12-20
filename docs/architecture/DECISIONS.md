# Architecture Decision Records (ADR)

Keep entries concise (10–15 lines each): **Date**, **Status**, **Context**, **Decision**, **Consequences**.

---

## ADR-001: Cross-Platform Verification & Conflict-Free GitHub Workflow

- **Date:** 2026-12-20
- **Status:** `ACCEPTED`
- **Context:** Two developers collaborate via GitHub (`XJoyken/bis`) across macOS (`aarch64`, case-insensitive APFS) and Fedora Linux (`ext4`/`btrfs`, case-sensitive FS), targeting a 40-point offline final project defense.
- **Decision:**
  1. Standardize repository guardrails in Python 3 stdlib (`scripts/verify.py`) enforcing exact path casing, `LF` line endings, i18n key parity, secret scanning, and Mermaid diagram invariants across local `.githooks` and Linux GitHub Actions CI.
  2. Isolate active branch plans in `docs/plans/<branch-slug>.md` while keeping `docs/handoff/STATUS.md` strictly for milestone baselines on `main` to prevent parallel PR merge conflicts.
- **Consequences:** Zero external runtime dependencies for repository checks, deterministic parity between macOS and Fedora, and conflict-free parallel feature branches.

---

## ADR-002: StratOS Application Stack, ML Portability & Modular i18n

- **Date:** 2026-12-20
- **Status:** `ACCEPTED`
- **Context:** StratOS requires 100% offline local boot without Docker across macOS ARM and Fedora Linux, real ML forecasting & anomaly detection, bilingual UI (`en`/`ru`), 4-entity search, and zero-conflict parallel feature development across `WP-01..WP-04`.
- **Decision:**
  1. **Backend (`backend/`):** Python 3.12 via `uv`, FastAPI, Uvicorn, SQLAlchemy 2.0, Pydantic v2, PyJWT, PBKDF2-SHA256 password hashing (stdlib `hashlib`, zero C-extension build issues), SQLite (`backend/data/stratos.db`, `PRAGMA foreign_keys=ON`, PostgreSQL-ready via `DATABASE_URL`), `pandas`, `numpy`, and pure-wheel `scikit-learn` (`HistGradientBoostingRegressor`, `Ridge`, `IsolationForest` — avoiding `xgboost`/`libomp`).
  2. **Decision Advisor:** Generic `httpx` client (`LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL`) with automatic deterministic data-driven offline fallback when unconfigured or offline.
  3. **Frontend (`frontend/`):** React 19 + TypeScript + Vite (`npm`), Tailwind CSS, Lucide icons, Recharts, TanStack Query, React Router, and modular per-feature locale files (`frontend/locales/{en,ru}/*.json`) pre-wired into `App.tsx` and `router.py` during Phase 1.
- **Consequences:** Instant `uv sync` and `npm ci` on both macOS ARM and Fedora, zero Docker overhead on exam day, and zero overlapping files across parallel Work Packages `WP-01..WP-04`.
