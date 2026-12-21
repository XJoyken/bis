#!/usr/bin/env python3
"""Cross-platform PostgreSQL container lifecycle helper (macOS OrbStack/Docker, Fedora Docker/Podman)."""

from __future__ import annotations

import argparse
import os
import platform
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

REPO_ROOT = Path(__file__).resolve().parents[1]
COMPOSE_FILE = REPO_ROOT / "docker-compose.yml"
SERVICE_NAME = "db"


def load_dotenv_defaults() -> dict[str, str]:
    """Read key=value pairs from .env as fallback defaults without mutating os.environ."""
    values: dict[str, str] = {}
    env_file = REPO_ROOT / ".env"
    if not env_file.is_file():
        return values
    try:
        for raw_line in env_file.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key:
                values[key] = val
    except OSError:
        return values
    return values


def get_env_value(key: str, dotenv_defaults: dict[str, str], fallback: str = "") -> str:
    val = os.environ.get(key)
    if val is not None and val != "":
        return val
    dot_val = dotenv_defaults.get(key)
    if dot_val is not None and dot_val != "":
        return dot_val
    return fallback


def resolve_pg_target() -> tuple[str, int, str, str]:
    """Resolve PostgreSQL host, port, user, and database from DATABASE_URL or defaults."""
    dotenv = load_dotenv_defaults()
    default_user = get_env_value("POSTGRES_USER", dotenv, "stratos")
    default_db = get_env_value("POSTGRES_DB", dotenv, "stratos")
    port_raw = get_env_value("STRATOS_PG_PORT", dotenv, "5432")
    try:
        default_port = int(port_raw)
    except ValueError:
        default_port = 5432

    db_url = get_env_value("DATABASE_URL", dotenv, "")
    if db_url:
        parsed = urlparse(db_url)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or default_port
        user = parsed.username or default_user
        db_name = parsed.path.lstrip("/") or default_db
        return host, port, user, db_name

    return "127.0.0.1", default_port, default_user, default_db


def is_ci_env() -> bool:
    return os.environ.get("CI", "").lower() in {"1", "true", "yes"}


def is_tcp_open(host: str, port: int, timeout: float = 1.0) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def is_pg_ready_local_cli(host: str, port: int, user: str, db_name: str) -> bool | None:
    pg_isready = shutil.which("pg_isready")
    if not pg_isready:
        return None
    try:
        res = subprocess.run(
            [pg_isready, "-h", host, "-p", str(port), "-U", user, "-d", db_name],
            capture_output=True,
            text=True,
            timeout=3,
        )
        return res.returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def detect_compose_cmd() -> tuple[str, list[str]] | None:
    """Detect available Compose CLI: docker compose -> podman compose -> podman-compose -> docker-compose."""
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
                return ("docker", [docker_bin, "compose"])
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
                return ("podman", [podman_bin, "compose"])
        except (OSError, subprocess.TimeoutExpired):
            pass

    podman_compose_bin = shutil.which("podman-compose")
    if podman_compose_bin:
        return ("podman", [podman_compose_bin])

    docker_compose_bin = shutil.which("docker-compose")
    if docker_compose_bin:
        return ("docker", [docker_compose_bin])

    return None


def print_runtime_help() -> None:
    print("[FAIL] No running container runtime available for PostgreSQL 16.", file=sys.stderr)
    print("  - macOS (OrbStack):  orb start   (install: brew install --cask orbstack)", file=sys.stderr)
    print("  - macOS (Docker):    start your Docker runtime and retry", file=sys.stderr)
    print("  - Fedora (Docker):   sudo systemctl start docker", file=sys.stderr)
    print("  - Fedora (Podman):   podman compose up -d db", file=sys.stderr)


def check_engine_running(engine: str) -> bool:
    binary = shutil.which(engine)
    if not binary:
        return False
    try:
        res = subprocess.run(
            [binary, "info"],
            capture_output=True,
            text=True,
            timeout=6,
        )
        return res.returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def ensure_runtime_ready(engine: str) -> bool:
    if check_engine_running(engine):
        return True

    if engine == "docker" and platform.system() == "Darwin":
        orb_bin = shutil.which("orb")
        if orb_bin:
            print("[INFO] Docker daemon is stopped; starting OrbStack via 'orb start'...")
            try:
                subprocess.run([orb_bin, "start"], check=False, timeout=60)
            except (OSError, subprocess.TimeoutExpired):
                pass
            deadline = time.monotonic() + 20.0
            while time.monotonic() < deadline:
                if check_engine_running("docker"):
                    print("[OK] OrbStack Docker engine is ready.")
                    return True
                time.sleep(1.0)

    print_runtime_help()
    return False


def compose_base_args(compose_cmd: list[str]) -> list[str]:
    return [*compose_cmd, "-f", str(COMPOSE_FILE)]


def is_pg_ready_in_container(compose_cmd: list[str], user: str, db_name: str) -> bool:
    cmd = [
        *compose_base_args(compose_cmd),
        "exec",
        "-T",
        SERVICE_NAME,
        "pg_isready",
        "-U",
        user,
        "-d",
        db_name,
    ]
    try:
        res = subprocess.run(cmd, cwd=REPO_ROOT, capture_output=True, text=True, timeout=4)
        return res.returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def wait_for_postgres(
    host: str,
    port: int,
    user: str,
    db_name: str,
    timeout: float,
    compose_cmd: list[str] | None = None,
) -> bool:
    deadline = time.monotonic() + max(timeout, 0.5)
    while True:
        if is_tcp_open(host, port, timeout=1.0):
            if compose_cmd is not None:
                if is_pg_ready_in_container(compose_cmd, user, db_name):
                    return True
            else:
                cli_ready = is_pg_ready_local_cli(host, port, user, db_name)
                if cli_ready is None or cli_ready is True:
                    return True
        if time.monotonic() >= deadline:
            return False
        time.sleep(0.5)


def cmd_wait(args: argparse.Namespace) -> int:
    host, port, user, db_name = resolve_pg_target()
    if wait_for_postgres(host, port, user, db_name, timeout=args.timeout):
        print(f"[OK] PostgreSQL is accepting connections at {host}:{port}.")
        return 0
    print(
        f"[FAIL] Timed out after {args.timeout:g}s waiting for PostgreSQL at {host}:{port}.",
        file=sys.stderr,
    )
    return 1


def cmd_up(args: argparse.Namespace) -> int:
    host, port, user, db_name = resolve_pg_target()

    if (args.skip_if_listening or is_ci_env()) and is_tcp_open(host, port):
        print(f"[OK] PostgreSQL already listening at {host}:{port}; skipping container startup.")
        return 0

    detected = detect_compose_cmd()
    if detected is None:
        if is_tcp_open(host, port):
            print(f"[OK] PostgreSQL already listening at {host}:{port} (no container runtime needed).")
            return 0
        print_runtime_help()
        return 1

    engine, compose_cmd = detected
    if not ensure_runtime_ready(engine):
        return 1

    if not COMPOSE_FILE.is_file():
        print(f"[FAIL] Missing compose file: {COMPOSE_FILE}", file=sys.stderr)
        return 1

    up_cmd = [*compose_base_args(compose_cmd), "up", "-d", SERVICE_NAME]
    print(f"[RUN] {' '.join(up_cmd)}")
    res = subprocess.run(up_cmd, cwd=REPO_ROOT)
    if res.returncode != 0:
        print("[FAIL] Failed to start PostgreSQL container.", file=sys.stderr)
        return res.returncode

    if wait_for_postgres(host, port, user, db_name, timeout=args.timeout, compose_cmd=compose_cmd):
        print(f"[OK] PostgreSQL ({engine}) is healthy and ready at {host}:{port}.")
        return 0

    print(
        f"[FAIL] PostgreSQL container started but did not become ready at {host}:{port} within {args.timeout:g}s.",
        file=sys.stderr,
    )
    return 1


def cmd_down(_args: argparse.Namespace) -> int:
    detected = detect_compose_cmd()
    if detected is None:
        print_runtime_help()
        return 1
    engine, compose_cmd = detected
    if not ensure_runtime_ready(engine):
        return 1
    res = subprocess.run([*compose_base_args(compose_cmd), "down"], cwd=REPO_ROOT)
    return res.returncode


def cmd_reset_volume(_args: argparse.Namespace) -> int:
    detected = detect_compose_cmd()
    if detected is None:
        print_runtime_help()
        return 1
    engine, compose_cmd = detected
    if not ensure_runtime_ready(engine):
        return 1
    res = subprocess.run([*compose_base_args(compose_cmd), "down", "-v"], cwd=REPO_ROOT)
    return res.returncode


def cmd_status(_args: argparse.Namespace) -> int:
    host, port, user, db_name = resolve_pg_target()
    listening = is_tcp_open(host, port)
    detected = detect_compose_cmd()
    runtime_label = f"{detected[0]} ({' '.join(detected[1])})" if detected else "none"
    print(f"Target:    {host}:{port} (db={db_name}, user={user})")
    print(f"TCP Ready: {'yes' if listening else 'no'}")
    print(f"Runtime:   {runtime_label}")

    if detected:
        engine, compose_cmd = detected
        if check_engine_running(engine):
            subprocess.run([*compose_base_args(compose_cmd), "ps", SERVICE_NAME], cwd=REPO_ROOT)
        else:
            print(f"Engine:    {engine} daemon is not running")
    return 0 if listening else 1


def cmd_logs(args: argparse.Namespace) -> int:
    detected = detect_compose_cmd()
    if detected is None:
        print_runtime_help()
        return 1
    engine, compose_cmd = detected
    if not ensure_runtime_ready(engine):
        return 1
    cmd = [*compose_base_args(compose_cmd), "logs", "--tail", str(args.tail), SERVICE_NAME]
    res = subprocess.run(cmd, cwd=REPO_ROOT)
    return res.returncode


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Manage the local StratOS PostgreSQL 16 container across macOS and Fedora Linux."
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_up = sub.add_parser("up", help="Start PostgreSQL container and wait until healthy.")
    p_up.add_argument("--timeout", type=float, default=30.0, help="Readiness wait timeout in seconds (default: 30).")
    p_up.add_argument(
        "--skip-if-listening",
        action="store_true",
        help="Return immediately if PostgreSQL is already accepting connections on target host:port.",
    )
    p_up.set_defaults(func=cmd_up)

    p_down = sub.add_parser("down", help="Stop and remove the PostgreSQL container (preserves volume).")
    p_down.set_defaults(func=cmd_down)

    p_reset = sub.add_parser("reset-volume", help="Stop container and wipe the PostgreSQL data volume (down -v).")
    p_reset.set_defaults(func=cmd_reset_volume)

    p_wait = sub.add_parser("wait", help="Wait for PostgreSQL to accept connections on target host:port.")
    p_wait.add_argument("--timeout", type=float, default=30.0, help="Wait timeout in seconds (default: 30).")
    p_wait.set_defaults(func=cmd_wait)

    p_status = sub.add_parser("status", help="Show detected container runtime and PostgreSQL health.")
    p_status.set_defaults(func=cmd_status)

    p_logs = sub.add_parser("logs", help="Show recent PostgreSQL container logs.")
    p_logs.add_argument("--tail", type=int, default=50, help="Number of log lines to display (default: 50).")
    p_logs.set_defaults(func=cmd_logs)

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    return int(args.func(args))


if __name__ == "__main__":
    sys.exit(main())
