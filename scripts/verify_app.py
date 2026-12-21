#!/usr/bin/env python3
"""Application stack verification runner (backend ruff/pytest + frontend tsc/eslint/build)."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = REPO_ROOT / "backend"
FRONTEND_DIR = REPO_ROOT / "frontend"


def run_step(label: str, cmd: list[str], cwd: Path) -> bool:
    start = time.monotonic()
    print(f"[RUN]  {label}: {' '.join(cmd)}")
    res = subprocess.run(cmd, cwd=cwd)
    elapsed_ms = int((time.monotonic() - start) * 1000)
    if res.returncode != 0:
        print(f"[FAIL] {label} ({elapsed_ms} ms)")
        return False
    print(f"[PASS] {label} ({elapsed_ms} ms)")
    return True


def ensure_postgres_ready(ci_mode: bool) -> bool:
    db_ctl = REPO_ROOT / "scripts" / "db_ctl.py"
    if not db_ctl.is_file():
        print("[FAIL] backend: missing scripts/db_ctl.py")
        return False

    if ci_mode:
        return run_step(
            "backend: wait for postgres",
            [sys.executable, str(db_ctl), "wait", "--timeout", "30"],
            REPO_ROOT,
        )

    probe = subprocess.run(
        [sys.executable, str(db_ctl), "wait", "--timeout", "3"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    if probe.returncode == 0:
        print("[PASS] backend: postgres reachable")
        return True

    if not run_step("backend: start postgres", [sys.executable, str(db_ctl), "up"], REPO_ROOT):
        print("[FAIL] backend: PostgreSQL is unavailable. Start it with 'make db-up' and retry.")
        return False
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify StratOS backend and frontend stacks.")
    parser.add_argument("--ci", action="store_true", help="Running in CI mode")
    args = parser.parse_args()

    failures = 0

    if BACKEND_DIR.is_dir():
        uv_bin = shutil.which("uv")
        if not uv_bin:
            print("[FAIL] backend: 'uv' not found in PATH")
            failures += 1
        else:
            if not run_step("backend: ruff lint", [uv_bin, "run", "--directory", "backend", "ruff", "check", "."], REPO_ROOT):
                failures += 1
            if not ensure_postgres_ready(args.ci):
                failures += 1
            elif not run_step("backend: pytest", [uv_bin, "run", "--directory", "backend", "pytest", "-q"], REPO_ROOT):
                failures += 1

    if FRONTEND_DIR.is_dir():
        npm_bin = shutil.which("npm")
        if not npm_bin:
            print("[FAIL] frontend: 'npm' not found in PATH")
            failures += 1
        else:
            if not run_step("frontend: tsc typecheck", [npm_bin, "--prefix", "frontend", "run", "typecheck"], REPO_ROOT):
                failures += 1
            if not run_step("frontend: eslint", [npm_bin, "--prefix", "frontend", "run", "lint"], REPO_ROOT):
                failures += 1
            if not run_step("frontend: vite build", [npm_bin, "--prefix", "frontend", "run", "build"], REPO_ROOT):
                failures += 1

    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
