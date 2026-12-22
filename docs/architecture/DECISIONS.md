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

---

## ADR-005: Migration from SQLite to Containerized PostgreSQL 16

- **Date:** 2026-12-21
- **Status:** `ACCEPTED`
- **Context:** While SQLite enabled rapid initial prototyping, StratOS benefits from full PostgreSQL 16 ACID concurrency, native foreign-key constraint enforcement, accurate Cyrillic case-insensitive search collation, and clean database isolation across dev, unit tests, and E2E verification—without sacrificing 100% offline local portability on macOS ARM and Fedora Linux.
- **Decision:**
  1. **Portable CLI Container (`docker-compose.yml`):** Run `postgres:16-alpine` via `docker compose` (compatible with OrbStack CLI on macOS and Docker Engine / Podman on Fedora), bound strictly to `127.0.0.1:5432`, using a named volume (`stratos_pgdata`) for Fedora SELinux compatibility and ICU UTF-8 locale (`--locale-provider=icu`) for reliable Cyrillic case-insensitive search.
  2. **Driver & Engine Configuration:** Adopt `psycopg[binary]` (Psycopg 3) with SQLAlchemy 2.0 (`postgresql+psycopg://`, `pool_pre_ping=True`), preserving the exact 11-entity relational schema and bundled FRED macro CSV without changing API contracts.
  3. **Reset, Test Isolation & Rollback:** Execute deadlock-free `TRUNCATE ... RESTART IDENTITY CASCADE` for 1-click Demo DB reset (`<1s`), isolate automated suites in dedicated `stratos_test` and `stratos_e2e` databases, and preserve the pre-migration SQLite state under Git tag `v1.0-sqlite-stable`.
- **Consequences:** Native PostgreSQL 16 durability, concurrent multi-client safety, deterministic test/E2E isolation, and instant rollback via `git checkout v1.0-sqlite-stable`; requires running `make db-up` before local development or verification.

---

## ADR-006: Alembic Migrations, TIMESTAMPTZ, Transactional Test Isolation & Bundle Splitting

- **Date:** 2026-12-22
- **Status:** `ACCEPTED`
- **Context:** Post-migration engineering audit identified five production-grade hardening opportunities: versioned schema migrations instead of `create_all`, timezone-aware UTC timestamps, order-independent test isolation, client-side localization of server error details, and route/vendor JS chunk splitting.
- **Decision:**
  1. **Alembic & `TIMESTAMPTZ`:** Manage all 11 PostgreSQL 16 tables via `backend/alembic` (`0001_initial_stratos_schema`) and programmatic `upgrade_db_to_head()` (converting pre-existing naive timestamps safely), using `DateTime(timezone=True)` and timezone-aware `datetime.now(UTC)` across ORM models and services.
  2. **Transactional Pytest Rollback:** Wrap every pytest function in an outer `Connection.begin()` transaction with `join_transaction_mode="create_savepoint"` in `backend/tests/conftest.py` so every test (including `TRUNCATE` resets) rolls back cleanly with zero inter-test coupling.
  3. **UX & RBAC Hardening:** Centralize bilingual server error localization inside `frontend/src/lib/error-i18n.ts` + `api.ts` (preserving canonical English API details for backend tests), enforce draft report visibility and author delete ownership, add full Create/Delete CRUD for `AlertThresholds`, group search hits with exact record deep-links, and split routes/vendors via `React.lazy` and Rollup `manualChunks` (`< 500 kB` per chunk).
- **Consequences:** Versioned schema evolution, UTC-safe audit timestamps, order-independent `72/72` backend tests, zero untranslated server errors in RU mode, and a lean `~142 kB` initial JS entry chunk.
