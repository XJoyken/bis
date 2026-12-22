#!/usr/bin/env python3
"""Cross-platform one-command toggle for StratOS Decision Advisor online/offline mode."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BASE_COMPOSE = REPO_ROOT / "docker-compose.yml"
PROD_COMPOSE = REPO_ROOT / "docker-compose.prod.yml"
LOCAL_FLAG_PATH = REPO_ROOT / ".runtime" / "advisor_mode.json"


def _detect_compose_cmd() -> list[str] | None:
    docker_bin = shutil.which("docker")
    if docker_bin:
        try:
            res = subprocess.run(
                [docker_bin, "compose", "version"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if res.returncode == 0:
                return [docker_bin, "compose"]
        except (OSError, subprocess.TimeoutExpired):
            pass

    podman_bin = shutil.which("podman")
    if podman_bin:
        try:
            res = subprocess.run(
                [podman_bin, "compose", "version"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if res.returncode == 0:
                return [podman_bin, "compose"]
        except (OSError, subprocess.TimeoutExpired):
            pass

    for fallback in ("docker-compose", "podman-compose"):
        found = shutil.which(fallback)
        if found:
            return [found]
    return None


def _compose_base_args(compose_cmd: list[str]) -> list[str]:
    return [
        *compose_cmd,
        "-f",
        str(BASE_COMPOSE),
        "-f",
        str(PROD_COMPOSE),
    ]


def _is_docker_app_running(compose_cmd: list[str]) -> bool:
    try:
        res = subprocess.run(
            [*_compose_base_args(compose_cmd), "ps", "--status", "running", "--services"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            timeout=8,
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    if res.returncode != 0:
        return False
    services = {line.strip() for line in res.stdout.splitlines() if line.strip()}
    return "app" in services


def _read_dotenv_bool(key: str, default: bool = False) -> bool:
    raw = os.environ.get(key)
    if raw is None:
        env_file = REPO_ROOT / ".env"
        if env_file.is_file():
            try:
                for line in env_file.read_text(encoding="utf-8").splitlines():
                    stripped = line.strip()
                    if not stripped or stripped.startswith("#") or "=" not in stripped:
                        continue
                    k, v = stripped.split("=", 1)
                    if k.strip() == key:
                        raw = v.strip().strip('"').strip("'")
                        break
            except OSError:
                raw = None
    if raw is None or raw == "":
        return default
    return raw.lower() in {"1", "true", "yes", "on"}


def _run_docker(compose_cmd: list[str], action: str, as_json: bool) -> int:
    cmd = [
        *_compose_base_args(compose_cmd),
        "exec",
        "-T",
        "app",
        "python",
        "-m",
        "app.cli.advisor_mode",
        action,
    ]
    if as_json:
        cmd.append("--json")
    res = subprocess.run(cmd, cwd=REPO_ROOT)
    return res.returncode


def _run_local(action: str, as_json: bool) -> int:
    if action in {"online", "on", "offline", "off"}:
        online = action in {"online", "on"}
        LOCAL_FLAG_PATH.parent.mkdir(parents=True, exist_ok=True)
        serialized = json.dumps({"online": online}, indent=2) + "\n"
        tmp_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="w",
                encoding="utf-8",
                dir=LOCAL_FLAG_PATH.parent,
                prefix=".advisor_mode.",
                suffix=".tmp",
                delete=False,
            ) as tmp_file:
                tmp_file.write(serialized)
                tmp_file.flush()
                os.fsync(tmp_file.fileno())
                tmp_path = Path(tmp_file.name)
            os.replace(tmp_path, LOCAL_FLAG_PATH)
        except Exception:
            if tmp_path is not None:
                tmp_path.unlink(missing_ok=True)
            raise
    elif action == "reset":
        LOCAL_FLAG_PATH.unlink(missing_ok=True)

    source = "env_default"
    online_state = _read_dotenv_bool("ADVISOR_ONLINE_ENABLED", default=False)
    if LOCAL_FLAG_PATH.is_file():
        try:
            data = json.loads(LOCAL_FLAG_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("online"), bool):
                online_state = data["online"]
                source = "runtime_override"
        except (OSError, json.JSONDecodeError):
            pass

    if as_json:
        print(
            json.dumps(
                {
                    "target": "local",
                    "online": online_state,
                    "mode": "online" if online_state else "offline",
                    "source": source,
                    "flag_path": str(LOCAL_FLAG_PATH),
                }
            )
        )
    else:
        mode_label = "ONLINE" if online_state else "OFFLINE"
        print(
            f"[OK] Decision Advisor mode (local): {mode_label} "
            f"(source={source}, path={LOCAL_FLAG_PATH})"
        )
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Toggle StratOS Decision Advisor between online (LLM) and offline modes at runtime.",
    )
    parser.add_argument(
        "action",
        choices=("online", "offline", "on", "off", "status", "reset"),
        help="Action: online/on, offline/off, status, or reset (revert to ADVISOR_ONLINE_ENABLED default).",
    )
    parser.add_argument(
        "--target",
        choices=("auto", "docker", "local"),
        default="auto",
        help="Target environment (default: auto-detect running Docker app container, else local).",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="as_json",
        help="Emit machine-readable JSON output.",
    )
    args = parser.parse_args(argv)

    compose_cmd = _detect_compose_cmd() if args.target in {"auto", "docker"} else None

    if args.target == "docker":
        if compose_cmd is None:
            print("[ERROR] Docker Compose CLI not found on PATH.", file=sys.stderr)
            return 1
        if not _is_docker_app_running(compose_cmd):
            print(
                "[ERROR] Hosted container 'app' is not running. Start it first (make host-up / docker compose up -d).",
                file=sys.stderr,
            )
            return 1
        return _run_docker(compose_cmd, args.action, args.as_json)

    if args.target == "auto" and compose_cmd is not None and _is_docker_app_running(compose_cmd):
        return _run_docker(compose_cmd, args.action, args.as_json)

    return _run_local(args.action, args.as_json)


if __name__ == "__main__":
    sys.exit(main())
