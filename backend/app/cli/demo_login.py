"""Toggle or inspect runtime quick demo login availability without restarting the server."""

from __future__ import annotations

import argparse
import json
import sys

from app.core.runtime_flags import (
    clear_demo_login_override,
    get_demo_login_state,
    set_demo_login_enabled,
)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Enable, disable, or inspect StratOS quick demo login at runtime.",
    )
    parser.add_argument(
        "action",
        choices=("on", "off", "status", "reset"),
        help="Action: 'on' enables demo login, 'off' disables it, 'status' shows current state, 'reset' reverts to DEMO_LOGIN_ENABLED env default.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="as_json",
        help="Emit machine-readable JSON output.",
    )
    args = parser.parse_args(argv)

    if args.action == "on":
        state = set_demo_login_enabled(True)
    elif args.action == "off":
        state = set_demo_login_enabled(False)
    elif args.action == "reset":
        state = clear_demo_login_override()
    else:
        state = get_demo_login_state()

    if args.as_json:
        print(
            json.dumps(
                {
                    "enabled": state.enabled,
                    "source": state.source,
                    "flag_path": str(state.flag_path),
                }
            )
        )
    else:
        status_label = "ENABLED" if state.enabled else "DISABLED"
        print(
            f"[OK] Quick demo login: {status_label} "
            f"(source={state.source}, path={state.flag_path})"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
