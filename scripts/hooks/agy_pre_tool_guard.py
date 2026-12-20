#!/usr/bin/env python3
"""Pre-execution command safety guard (0 tokens overhead on allowed commands).

Blocks bypassing Git hooks (--no-verify), force-pushing main, dumping raw .env files,
or passing Co-Authored-By / AI attribution trailers in gh pr commands.
"""

from __future__ import annotations

import json
import re
import sys

NO_VERIFY_RE = re.compile(r"\bgit\s+(?:commit|push)\b.*(?:\s--no-verify\b|\s-[a-zA-Z]*n\b)")
FORCE_MAIN_RE = re.compile(r"\bgit\s+push\b.*(?:--force|-f)\b.*\bmain\b")
ENV_DUMP_RE = re.compile(r"\b(?:cat|less|more|head|tail|bat)\s+(?:['\"]?[^\s'\"]*/)?\.env(?:\.(?!example\b)[a-zA-Z0-9_-]+)?\b")
GH_PR_CMD_RE = re.compile(r"\bgh\s+pr\s+(?:create|edit|review|comment)\b")
ATTRIBUTION_RE = re.compile(
    r"(?:\bco-authored-by\s*:|\bgenerated\s+(?:with|by)\b|\bai[-\s]+generated\b|\bai\s+review\b)",
    re.IGNORECASE,
)


def emit(decision: str, reason: str = "") -> None:
    payload: dict[str, str] = {"decision": decision}
    if reason:
        payload["reason"] = reason
    sys.stdout.write(json.dumps(payload))


def main() -> int:
    try:
        data = json.load(sys.stdin)
    except Exception:
        emit("allow")
        return 0

    tool = data.get("toolCall") or {}
    if tool.get("name") != "run_command":
        emit("allow")
        return 0

    cmd = str((tool.get("args") or {}).get("CommandLine") or "")

    if NO_VERIFY_RE.search(cmd) and "--dry-run" not in cmd:
        emit("deny", "Bypassing .githooks via --no-verify / -n is prohibited by workspace policy.")
        return 0

    if FORCE_MAIN_RE.search(cmd):
        emit("deny", "Force-pushing to 'main' is prohibited. Open a Pull Request instead.")
        return 0

    if ENV_DUMP_RE.search(cmd):
        emit("deny", "Printing raw .env secret files to command output is blocked.")
        return 0

    if GH_PR_CMD_RE.search(cmd) and ATTRIBUTION_RE.search(cmd):
        emit("deny", "PR titles, descriptions, and review comments must not contain Co-Authored-By or AI attribution.")
        return 0

    emit("allow")
    return 0


if __name__ == "__main__":
    sys.exit(main())
