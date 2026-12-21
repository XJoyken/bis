#!/usr/bin/env python3
"""Cross-OS filesystem & portability check (macOS APFS <-> Fedora Linux ext4/btrfs)."""

from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

REPO_ROOT = Path(__file__).resolve().parents[2]

BINARY_SUFFIXES = {
    ".docx", ".pptx", ".pdf", ".png", ".jpg", ".jpeg", ".webp",
    ".gif", ".ico", ".woff", ".woff2", ".ttf", ".eot", ".zip",
}
REQUIRED_EXECUTABLES = [
    ".githooks/pre-commit",
    ".githooks/commit-msg",
    "scripts/verify.sh",
    "scripts/verify.py",
    "scripts/verify_app.py",
    "scripts/onboard.py",
    "scripts/db_ctl.py",
]
HOST_PATH_RE = re.compile(r"(?:/Users/[A-Za-z0-9._-]+/|/home/[A-Za-z0-9._-]+/)")


def tracked_or_workspace_files() -> list[str]:
    paths: set[str] = set()
    for cmd in (
        ["git", "ls-files"],
        ["git", "diff", "--cached", "--name-only", "--diff-filter=ACMR"],
    ):
        res = subprocess.run(cmd, cwd=REPO_ROOT, capture_output=True, text=True)
        if res.returncode == 0:
            for line in res.stdout.splitlines():
                if line.strip():
                    paths.add(line.strip())
    if not paths:
        for p in REPO_ROOT.rglob("*"):
            if p.is_file() and ".git" not in p.parts:
                paths.add(p.relative_to(REPO_ROOT).as_posix())
    return sorted(paths)


def verify_exact_disk_case(rel_posix: str) -> str | None:
    cur = REPO_ROOT
    for part in PurePosixPath(rel_posix).parts:
        try:
            entries = set(os.listdir(cur))
        except OSError:
            return None
        if part not in entries:
            ci_match = next((e for e in entries if e.lower() == part.lower()), None)
            if ci_match:
                return f"path case mismatch: git/ref has '{part}' but disk has '{ci_match}' in '{rel_posix}'"
            return None
        cur = cur / part
    return None


def main() -> int:
    errors: list[str] = []
    files = tracked_or_workspace_files()
    self_rel = Path(__file__).resolve().relative_to(REPO_ROOT).as_posix()

    # 1. Case-insensitive path collisions across files
    seen_lower: dict[str, str] = {}
    for rel in files:
        low = rel.lower()
        if low in seen_lower and seen_lower[low] != rel:
            errors.append(f"case-insensitive collision: '{seen_lower[low]}' vs '{rel}' (breaks macOS/Linux sync)")
        else:
            seen_lower[low] = rel

        mismatch = verify_exact_disk_case(rel)
        if mismatch:
            errors.append(mismatch)

    # 2. CRLF & leaked machine-local home paths in text files
    for rel in files:
        full = REPO_ROOT / rel
        if not full.is_file() or PurePosixPath(rel).suffix.lower() in BINARY_SUFFIXES:
            continue
        raw = full.read_bytes()
        if b"\r\n" in raw:
            errors.append(f"{rel}: contains CRLF (\\r\\n) line endings; convert to LF")
        if rel == self_rel:
            continue
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            continue
        for lineno, line in enumerate(text.splitlines(), 1):
            if HOST_PATH_RE.search(line):
                errors.append(f"{rel}:{lineno}: hardcoded machine-specific user path (/Users/... or /home/...)")

    # 3. Executable bit check on disk (+x) and in Git index (100755)
    stage_modes: dict[str, str] = {}
    stage_res = subprocess.run(
        ["git", "ls-files", "--stage", "--"] + REQUIRED_EXECUTABLES,
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    if stage_res.returncode == 0:
        for line in stage_res.stdout.splitlines():
            parts = line.split("\t", 1)
            if len(parts) == 2:
                meta = parts[0].split()
                if meta:
                    stage_modes[parts[1].strip()] = meta[0]

    for req in REQUIRED_EXECUTABLES:
        p = REPO_ROOT / req
        if not p.is_file():
            errors.append(f"{req}: missing required executable script")
            continue
        if not os.access(p, os.X_OK):
            errors.append(f"{req}: missing executable permission (+x) on filesystem")
        if req in stage_modes and stage_modes[req] != "100755":
            errors.append(f"{req}: Git index mode is {stage_modes[req]} (expected 100755)")

    if errors:
        print("[FAIL] check-fs-portability:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print("[PASS] check-fs-portability: exact path casing, LF endings, +x modes, and zero host paths.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
