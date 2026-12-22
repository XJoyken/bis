"""Toggle or inspect runtime Decision Advisor online/offline mode without restarting."""

from __future__ import annotations

import argparse
import json
import sys

from app.core.runtime_flags import (
    clear_advisor_mode_override,
    get_advisor_mode_state,
    set_advisor_online_enabled,
)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Switch StratOS Decision Advisor between online (LLM) and offline modes at runtime.",
    )
    parser.add_argument(
        "action",
        choices=("online", "offline", "on", "off", "status", "reset"),
        help=(
            "Action: 'online'/'on' allows external LLM calls, 'offline'/'off' forces deterministic "
            "offline engine, 'status' shows current state, 'reset' reverts to ADVISOR_ONLINE_ENABLED default."
        ),
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="as_json",
        help="Emit machine-readable JSON output.",
    )
    args = parser.parse_args(argv)

    if args.action in {"online", "on"}:
        state = set_advisor_online_enabled(True)
    elif args.action in {"offline", "off"}:
        state = set_advisor_online_enabled(False)
    elif args.action == "reset":
        state = clear_advisor_mode_override()
    else:
        state = get_advisor_mode_state()

    mode_label = "ONLINE" if state.online else "OFFLINE"
    if args.as_json:
        print(
            json.dumps(
                {
                    "online": state.online,
                    "mode": "online" if state.online else "offline",
                    "source": state.source,
                    "flag_path": str(state.flag_path),
                }
            )
        )
    else:
        print(
            f"[OK] Decision Advisor mode: {mode_label} "
            f"(source={state.source}, path={state.flag_path})"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
