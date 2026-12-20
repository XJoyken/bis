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

## ADR-002: Application Technology Stack

- **Date:** `TBD`
- **Status:** `PENDING`
- **Context:** Stack must support `>= 6` interactive features, `>= 2` UI locales with key parity, 2–3 entity search, RBAC Admin CRUD, relational DB (`>= 5` entities with PK/FK), and 100% offline local startup.
- **Decision:** `[TBD after topic approval]`
- **Consequences:** `[TBD — wire lint/typecheck/tests/build into scripts/verify_app.py once chosen]`
