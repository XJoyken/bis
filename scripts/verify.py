#!/usr/bin/env python3
"""Unified cross-platform verification runner for macOS, Fedora Linux, and GitHub Actions CI."""

from __future__ import annotations

import argparse
import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]

CORE_CHECKS = [
    "scripts/checks/check-secrets.py",
    "scripts/checks/check-fs-portability.py",
    "scripts/checks/check-rubric-links.py",
    "scripts/checks/check-i18n-parity.py",
]


def main() -> int:
    parser = argparse.ArgumentParser(description="Run workspace and rubric verification checks.")
    parser.add_argument("--ci", action="store_true", help="Running inside GitHub Actions CI")
    parser.add_argument("--pre-commit", action="store_true", help="Running inside Git pre-commit hook")
    parser.add_argument("--skip-app", action="store_true", help="Run workspace/doc/i18n checks only")
    args = parser.parse_args()

    mode = "CI" if args.ci else ("PRE-COMMIT" if args.pre_commit else "LOCAL")
    start = time.monotonic()
    print(f"=== BIS Workspace Verification ({mode}) ===")

    failures = 0
    for rel in CORE_CHECKS:
        script = REPO_ROOT / rel
        res = subprocess.run([sys.executable, str(script)], cwd=REPO_ROOT)
        if res.returncode != 0:
            failures += 1

    app_verify = REPO_ROOT / "scripts" / "verify_app.py"
    if app_verify.is_file() and not args.pre_commit and not args.skip_app:
        cmd = [sys.executable, str(app_verify)] + (["--ci"] if args.ci else [])
        res = subprocess.run(cmd, cwd=REPO_ROOT)
        if res.returncode != 0:
            failures += 1

    elapsed_ms = int((time.monotonic() - start) * 1000)
    if failures:
        print(f"=== VERIFICATION FAILED ({failures} check(s) failed in {elapsed_ms} ms) ===")
        return 1

    print(f"=== ALL CHECKS PASSED ({elapsed_ms} ms) ===")
    return 0


if __name__ == "__main__":
    sys.exit(main())
