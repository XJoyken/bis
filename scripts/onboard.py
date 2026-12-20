#!/usr/bin/env python3
"""One-command developer onboarding for macOS and Fedora Linux."""

from __future__ import annotations

import os
import platform
import shutil
import stat
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]

EXECUTABLE_PATHS = [
    ".githooks/pre-commit",
    ".githooks/commit-msg",
    "scripts/verify.py",
    "scripts/verify_app.py",
    "scripts/verify.sh",
    "scripts/onboard.py",
    "scripts/github/protect_main.py",
    "scripts/hooks/agy_pre_tool_guard.py",
    "scripts/checks/check-secrets.py",
    "scripts/checks/check-fs-portability.py",
    "scripts/checks/check-i18n-parity.py",
    "scripts/checks/check-rubric-links.py",
]


def detect_platform() -> tuple[str, bool]:
    sys_name = platform.system()
    is_fedora = False
    if sys_name == "Linux":
        is_fedora = Path("/etc/fedora-release").exists()
        if not is_fedora and Path("/etc/os-release").exists():
            txt = Path("/etc/os-release").read_text(encoding="utf-8", errors="ignore").lower()
            is_fedora = "fedora" in txt
    label = "Fedora Linux" if is_fedora else f"{sys_name} ({platform.machine()})"
    return label, is_fedora


def ensure_executable_bits() -> None:
    for rel in EXECUTABLE_PATHS:
        p = REPO_ROOT / rel
        if p.is_file():
            p.chmod(0o755)


def configure_git_hooks() -> None:
    subprocess.run(["git", "config", "core.hooksPath", ".githooks"], cwd=REPO_ROOT, check=True)
    print("[OK] Git hooks path configured -> .githooks")


def check_tool(cmd: str, required: bool = True) -> bool:
    path = shutil.which(cmd)
    if path:
        ver = subprocess.run([cmd, "--version"], capture_output=True, text=True)
        first = (ver.stdout or ver.stderr).splitlines()[0] if (ver.stdout or ver.stderr) else "detected"
        print(f"[OK] {cmd:<8} -> {path} ({first.strip()})")
        return True
    tag = "[WARN]" if not required else "[MISSING]"
    print(f"{tag} {cmd:<8} -> not found in PATH")
    return not required


def check_playwright_cache(is_fedora: bool) -> None:
    home = Path.home()
    candidates = [
        home / "Library" / "Caches" / "ms-playwright",  # macOS
        home / ".cache" / "ms-playwright",              # Linux / Fedora
    ]
    has_chromium = any(
        c.is_dir() and any(d.name.startswith("chromium") for d in c.iterdir())
        for c in candidates
    )
    if has_chromium:
        print("[OK] Playwright Chromium browser cache detected.")
    else:
        print("[INFO] Playwright Chromium cache not detected yet. Install once for headless E2E/MCP:")
        print("       npx playwright install chromium")
        if is_fedora:
            print("       # Fedora system shared libraries for headless Chromium:")
            print(
                "       sudo dnf install -y nss nspr atk at-spi2-atk cups-libs libdrm libxkbcommon \\\n"
                "         libXcomposite libXdamage libXfixes libXrandr mesa-libgbm pango alsa-lib"
            )


def check_gh_auth() -> None:
    if not shutil.which("gh"):
        return
    res = subprocess.run(["gh", "auth", "status"], capture_output=True, text=True)
    if res.returncode == 0:
        print("[OK] GitHub CLI (gh) authenticated.")
    else:
        print("[INFO] GitHub CLI not logged in yet -> run: gh auth login")


def main() -> int:
    os_label, is_fedora = detect_platform()
    print(f"=== BIS Workspace Onboarding [{os_label}] ===")

    ensure_executable_bits()
    configure_git_hooks()

    ok = True
    for req in ("git", "python3", "node", "npx"):
        ok = check_tool(req, required=True) and ok
    check_tool("rg", required=False)
    check_tool("gh", required=False)

    check_gh_auth()
    check_playwright_cache(is_fedora)

    print("")
    res = subprocess.run([sys.executable, str(REPO_ROOT / "scripts" / "verify.py")], cwd=REPO_ROOT)
    if not ok or res.returncode != 0:
        print("\n[FAIL] Onboarding completed with missing prerequisites or verification errors.")
        return 1

    print("\n[READY] Workspace is configured and verified. Create a branch with: git switch -c feat/<slug>")
    return 0


if __name__ == "__main__":
    sys.exit(main())
