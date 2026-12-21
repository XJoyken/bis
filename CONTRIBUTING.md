# Contributing Guide (macOS & Fedora Workflow)

## 1. Local Environment Setup

1. Clone the repository and run onboarding:
   ```bash
   python3 scripts/onboard.py
   ```
2. **PostgreSQL 16 Container Runtime (`docker compose`):**
   - **macOS:** Install and start OrbStack CLI (`brew install orbstack && orb start`) or Docker CLI.
   - **Fedora Linux:** Install Docker Engine (`sudo dnf install -y docker-cli docker-compose-plugin && sudo systemctl enable --now docker`) or Podman (`sudo dnf install -y podman podman-compose`).
   - Install dependencies, boot PostgreSQL 16, seed demo data, and launch local servers:
     ```bash
     make install
     make db-up
     make seed-reset
     make dev
     ```
   - Stop the database container when finished with `make db-down`.
3. Authenticate GitHub CLI (`gh auth login`) for creating and reviewing pull requests from the terminal.
4. **Headless Browser Dependencies (E2E Verification):**
   - **macOS:** `npx playwright install chromium`
   - **Fedora Linux:**
     ```bash
     npx playwright install chromium
     sudo dnf install -y nss nspr atk at-spi2-atk cups-libs libdrm libxkbcommon \
       libXcomposite libXdamage libXfixes libXrandr mesa-libgbm pango alsa-lib
     ```

## 2. Branching & Parallel Work Rules

- **Never commit directly to `main`** (enforced locally by `.githooks/pre-commit` and remotely by GitHub branch protection).
- Create short-lived branches from `origin/main`:
  - `feat/<slug>` — new product functionalities
  - `fix/<slug>` — bug fixes
  - `docs/<slug>` — specifications, diagrams, presentation docs
  - `chore/<slug>` — tooling, CI, database seeds
- **Conflict-Free Planning:**
  - Record branch scope and progress in `docs/plans/<branch-slug>.md` (copied from [docs/plans/PLAN_TEMPLATE.md](docs/plans/PLAN_TEMPLATE.md)).
  - Update [docs/handoff/STATUS.md](docs/handoff/STATUS.md) **only** at milestone transitions.
  - Keep machine-local scratch notes in `docs/handoff/LOCAL_NOTES.md` (gitignored).

## 3. Pull Requests & Code Review

1. Verify all checks pass locally:
   ```bash
   python3 scripts/verify.py
   ```
2. Push your branch and open a pull request following [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md):
   ```bash
   git push -u origin HEAD
   gh pr create --fill-first
   ```
3. **Merge & Optional Peer Review:** Any team member can merge their own PR via **Squash Merge** as soon as `CI / verify` passes (`0` mandatory approvals so work is never blocked); run `gh pr diff` / `gh pr review` whenever cross-checking larger changes.
4. **Commit & PR Hygiene:** Write standard engineering commit messages and PR descriptions without automated tool trailers or `Co-Authored-By` stamps (enforced by `.githooks/commit-msg`).

## 4. macOS <-> Fedora Portability Rules

- **Case Sensitivity:** macOS APFS is case-insensitive by default; Fedora (`ext4`/`btrfs`) and Linux CI are case-sensitive. `check-fs-portability.py` blocks mismatched casing automatically.
- **Container Storage & SELinux:** `docker-compose.yml` uses a named volume (`stratos_pgdata`) bound to `127.0.0.1:5432` rather than a host bind mount so PostgreSQL 16 runs identically on macOS OrbStack and SELinux-enforcing Fedora Linux.
- **Line Endings & Scripts:** `.gitattributes` enforces `LF`. Write shell scripts in strict POSIX `sh` or Python 3 stdlib.
