# BIS Final Project Repository

Project workspace for the *Basics of Information Systems* final defense (`40 pts`: `15 pts` Presentation + `25 pts` Live Demo).
Repository: `https://github.com/XJoyken/bis.git`

## Quickstart (macOS & Fedora Linux)

```bash
git clone https://github.com/XJoyken/bis.git
cd bis
python3 scripts/onboard.py
python3 scripts/verify.py
```

`scripts/onboard.py` configures `.githooks`, checks CLI prerequisites (`git`, `python3`, `node`/`npx`, `rg`, `gh`), prints OS-specific Playwright Chromium setup instructions (including Fedora `dnf` libraries if missing), and runs workspace verification.

## Repository Layout

- **[docs/exam/RUBRIC_CHECKLIST.md](docs/exam/RUBRIC_CHECKLIST.md)** — 40-point grading checklist (`PRES-01..07`, `DEMO-01..04`).
- **[docs/specs/](docs/specs/)** & **[docs/architecture/](docs/architecture/)** — Modular PRD, feature specs, Mermaid ER (`>= 5` entities, PK/FK) & Use-Case (`>= 3` actors, `>= 5` use cases) diagrams, RBAC matrix, and ADRs.
- **[docs/presentation/SLIDE_DECK_MAP.md](docs/presentation/SLIDE_DECK_MAP.md)** — Traceability map linking the 7 mandatory presentation slides to codebase evidence.
- **[docs/plans/](docs/plans/)** & **[docs/handoff/STATUS.md](docs/handoff/STATUS.md)** — Per-branch implementation plans and milestone baseline tracking.
- **[scripts/](scripts/)** — Cross-platform verification checks, Git hook setup, and GitHub branch protection helper.

## Common Commands

| Command | Purpose |
| :--- | :--- |
| `python3 scripts/onboard.py` | One-time developer machine setup (macOS / Fedora) |
| `python3 scripts/verify.py` (or `make verify`) | Run secret, path-case, i18n parity, link, and diagram checks |
| `python3 scripts/github/protect_main.py` | Configure GitHub `main` branch protection & Squash Merge via `gh` |

See **[CONTRIBUTING.md](CONTRIBUTING.md)** for team branching, pull request, and code review guidelines.
