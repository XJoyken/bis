"""Runtime feature flags backed by an optional state file with env-var defaults."""

from __future__ import annotations

import json
import logging
import os
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from app.core.config import settings

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent
DEMO_LOGIN_FLAG_FILENAME = "demo_login.json"


@dataclass(frozen=True)
class DemoLoginState:
    enabled: bool
    source: Literal["runtime_override", "env_default"]
    flag_path: Path


def get_runtime_state_dir() -> Path:
    configured = settings.runtime_state_dir.strip()
    if configured:
        return Path(configured)
    if (ROOT_DIR / "backend").is_dir():
        return ROOT_DIR / ".runtime"
    return BACKEND_DIR / ".runtime"


def get_demo_login_flag_path() -> Path:
    return get_runtime_state_dir() / DEMO_LOGIN_FLAG_FILENAME


def get_demo_login_state() -> DemoLoginState:
    flag_path = get_demo_login_flag_path()
    if flag_path.is_file():
        try:
            payload = json.loads(flag_path.read_text(encoding="utf-8"))
            if isinstance(payload, dict) and isinstance(payload.get("enabled"), bool):
                return DemoLoginState(
                    enabled=payload["enabled"],
                    source="runtime_override",
                    flag_path=flag_path,
                )
        except (OSError, json.JSONDecodeError) as exc:
            logger.warning("Failed to read runtime demo-login flag '%s': %s", flag_path, exc)

    return DemoLoginState(
        enabled=bool(settings.demo_login_enabled),
        source="env_default",
        flag_path=flag_path,
    )


def is_demo_login_enabled() -> bool:
    return get_demo_login_state().enabled


def set_demo_login_enabled(enabled: bool) -> DemoLoginState:
    flag_path = get_demo_login_flag_path()
    flag_path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps({"enabled": bool(enabled)}, indent=2) + "\n"

    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=flag_path.parent,
            prefix=".demo_login.",
            suffix=".tmp",
            delete=False,
        ) as tmp_file:
            tmp_file.write(serialized)
            tmp_file.flush()
            os.fsync(tmp_file.fileno())
            tmp_path = Path(tmp_file.name)
        os.replace(tmp_path, flag_path)
    except Exception:
        if tmp_path is not None:
            tmp_path.unlink(missing_ok=True)
        raise

    return get_demo_login_state()


def clear_demo_login_override() -> DemoLoginState:
    flag_path = get_demo_login_flag_path()
    flag_path.unlink(missing_ok=True)
    return get_demo_login_state()
