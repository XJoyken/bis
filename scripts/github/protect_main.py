#!/usr/bin/env python3
"""Configure GitHub merge hygiene and 'main' branch protection via gh CLI."""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


def detect_repo_slug() -> str:
    res = subprocess.run(
        ["git", "remote", "get-url", "origin"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    url = res.stdout.strip()
    m = re.search(r"github\.com[:/]([^/]+/[^/.]+)(?:\.git)?$", url)
    if not m:
        raise RuntimeError(f"Could not parse GitHub owner/repo slug from origin URL: {url}")
    return m.group(1)


def gh_api(method: str, endpoint: str, payload: dict, dry_run: bool) -> subprocess.CompletedProcess[str] | None:
    body = json.dumps(payload, indent=2)
    if dry_run:
        print(f"[DRY-RUN] gh api --method {method} {endpoint}\n{body}\n")
        return None
    return subprocess.run(
        ["gh", "api", "--method", method, "-H", "Accept: application/vnd.github+json", endpoint, "--input", "-"],
        input=body,
        text=True,
        capture_output=True,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Apply GitHub Squash Merge & main protection rules.")
    parser.add_argument("--repo", help="Override owner/repo (default: parsed from origin remote)")
    parser.add_argument("--reviews", type=int, default=0, help="Required approving review count (default: 0)")
    parser.add_argument("--dry-run", action="store_true", help="Print API payloads without mutating GitHub")
    args = parser.parse_args()

    slug = args.repo or detect_repo_slug()
    print(f"=== Configuring GitHub Repository Settings for {slug} ===")

    # 1. Repository merge settings: Squash Merge + auto-delete head branches
    repo_settings = {
        "allow_squash_merge": True,
        "allow_merge_commit": False,
        "allow_rebase_merge": True,
        "delete_branch_on_merge": True,
    }
    res = gh_api("PATCH", f"repos/{slug}", repo_settings, args.dry_run)
    if res and res.returncode != 0:
        print(f"[FAIL] Could not update repo merge settings:\n{res.stderr.strip()}")
        return 1
    if not args.dry_run:
        print("[OK] Enabled Squash Merge + automatic head branch deletion.")

    # 2. Branch protection / Ruleset on main (requires 'main' branch to exist on remote first)
    ruleset_payload = {
        "name": "main-protection",
        "target": "branch",
        "enforcement": "active",
        "conditions": {"ref_name": {"include": ["refs/heads/main"], "exclude": []}},
        "rules": [
            {"type": "deletion"},
            {"type": "non_fast_forward"},
            {
                "type": "pull_request",
                "parameters": {
                    "required_approving_review_count": args.reviews,
                    "dismiss_stale_reviews_on_push": args.reviews > 0,
                    "require_code_owner_review": False,
                    "require_last_push_approval": False,
                    "required_review_thread_resolution": args.reviews > 0,
                },
            },
            {
                "type": "required_status_checks",
                "parameters": {
                    "strict_required_status_checks_policy": False,
                    "required_status_checks": [{"context": "verify"}],
                },
            },
        ],
    }

    existing_id = ""
    if not args.dry_run:
        lookup = subprocess.run(
            ["gh", "api", f"repos/{slug}/rulesets", "--jq", '.[] | select(.name=="main-protection") | .id'],
            text=True,
            capture_output=True,
        )
        if lookup.returncode == 0:
            existing_id = lookup.stdout.strip().splitlines()[0] if lookup.stdout.strip() else ""

    method = "PUT" if existing_id else "POST"
    endpoint = f"repos/{slug}/rulesets/{existing_id}" if existing_id else f"repos/{slug}/rulesets"
    res = gh_api(method, endpoint, ruleset_payload, args.dry_run)
    if res:
        if res.returncode == 0:
            print(
                f"[OK] GitHub branch ruleset 'main-protection' active "
                f"(PR + 'verify' CI required, required approvals={args.reviews})."
            )
        else:
            print("[WARN] Could not create repository ruleset via API (note: private repos on GitHub Free")
            print("       require GitHub Pro/Education for branch protection/rulesets, or an existing remote 'main').")
            print(f"       GitHub response: {res.stderr.strip()}")
            return 1

    return 0


if __name__ == "__main__":
    sys.exit(main())
