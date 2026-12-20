#!/usr/bin/env python3
"""Deterministic secret & sensitive-file scanner (Python 3 stdlib)."""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

REPO_ROOT = Path(__file__).resolve().parents[2]

ALLOWED_ENV_NAMES = {".env.example", ".env.sample", ".env.template"}
FORBIDDEN_SUFFIXES = {".pem", ".key", ".p12", ".pfx", ".keystore"}
FORBIDDEN_NAMES = {"id_rsa", "id_ed25519", "credentials.json"}
BINARY_SUFFIXES = {
    ".docx", ".pptx", ".pdf", ".png", ".jpg", ".jpeg", ".webp",
    ".gif", ".ico", ".woff", ".woff2", ".ttf", ".eot", ".zip",
}

SECRET_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("Private Key Header", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
    ("API Secret Key (sk-*)", re.compile(r"\bsk-(?:proj-|ant-api\d{2}-)?[A-Za-z0-9_-]{28,}\b")),
    ("GitHub Personal/App Token", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b")),
    ("Google API Key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("AWS Access Key ID", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    (
        "Database URI With Embedded Password",
        re.compile(
            r"\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis)://"
            r"[^/\s:@]+:[^/\s@]{8,}@(?!localhost\b|127\.0\.0\.1\b|db\b|postgres\b|example\.com\b)"
        ),
    ),
]


def candidate_files() -> list[str]:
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


def is_forbidden_filename(rel_posix: str) -> str | None:
    p = PurePosixPath(rel_posix)
    name = p.name
    if (name == ".env" or name.startswith(".env.")) and name not in ALLOWED_ENV_NAMES:
        return f"forbidden environment file '{rel_posix}' (only .env.example allowed)"
    if name in FORBIDDEN_NAMES or name.startswith("service-account") and name.endswith(".json"):
        return f"forbidden credential file '{rel_posix}'"
    if p.suffix.lower() in FORBIDDEN_SUFFIXES:
        return f"forbidden key/certificate file '{rel_posix}'"
    return None


def main() -> int:
    violations: list[str] = []
    self_rel = Path(__file__).resolve().relative_to(REPO_ROOT).as_posix()

    for rel in candidate_files():
        full = REPO_ROOT / rel
        if not full.is_file():
            continue

        reason = is_forbidden_filename(rel)
        if reason:
            violations.append(reason)
            continue

        if rel == self_rel or PurePosixPath(rel).suffix.lower() in BINARY_SUFFIXES:
            continue

        try:
            content = full.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue

        for lineno, line in enumerate(content.splitlines(), 1):
            if "nosecret" in line:
                continue
            for label, pattern in SECRET_PATTERNS:
                if pattern.search(line):
                    violations.append(f"{rel}:{lineno}: potential {label} detected")

    if violations:
        print("[FAIL] check-secrets:")
        for v in violations:
            print(f"  - {v}")
        return 1

    print("[PASS] check-secrets: zero leaked secrets or forbidden .env/key files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
