"""Runtime feature flags backed by optional state files with env-var defaults."""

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
ADVISOR_MODE_FLAG_FILENAME = "advisor_mode.json"


@dataclass(frozen=True)
class DemoLoginState:
    enabled: bool
    source: Literal["runtime_override", "env_default"]
    flag_path: Path


@dataclass(frozen=True)
class AdvisorModeState:
    online: bool
    source: Literal["runtime_override", "env_default"]
    flag_path: Path


def get_runtime_state_dir() -> Path:
    configured = settings.runtime_state_dir.strip()
    if configured:
        return Path(configured)
    if (ROOT_DIR / "backend").is_dir():
        return ROOT_DIR / ".runtime"
    return BACKEND_DIR / ".runtime"


def _read_bool_flag(flag_path: Path, key: str) -> bool | None:
    if not flag_path.is_file():
        return None
    try:
        payload = json.loads(flag_path.read_text(encoding="utf-8"))
        if isinstance(payload, dict) and isinstance(payload.get(key), bool):
            return payload[key]
    except (OSError, json.JSONDecodeError) as exc:
        logger.warning("Failed to read runtime flag '%s': %s", flag_path, exc)
    return None


def _write_bool_flag(flag_path: Path, key: str, value: bool) -> None:
    flag_path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps({key: bool(value)}, indent=2) + "\n"

    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=flag_path.parent,
            prefix=f".{flag_path.stem}.",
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


def get_demo_login_flag_path() -> Path:
    return get_runtime_state_dir() / DEMO_LOGIN_FLAG_FILENAME


def get_demo_login_state() -> DemoLoginState:
    flag_path = get_demo_login_flag_path()
    override = _read_bool_flag(flag_path, "enabled")
    if override is not None:
        return DemoLoginState(enabled=override, source="runtime_override", flag_path=flag_path)

    return DemoLoginState(
        enabled=bool(settings.demo_login_enabled),
        source="env_default",
        flag_path=flag_path,
    )


def is_demo_login_enabled() -> bool:
    return get_demo_login_state().enabled


def set_demo_login_enabled(enabled: bool) -> DemoLoginState:
    _write_bool_flag(get_demo_login_flag_path(), "enabled", enabled)
    return get_demo_login_state()


def clear_demo_login_override() -> DemoLoginState:
    get_demo_login_flag_path().unlink(missing_ok=True)
    return get_demo_login_state()


def get_advisor_mode_flag_path() -> Path:
    return get_runtime_state_dir() / ADVISOR_MODE_FLAG_FILENAME


def get_advisor_mode_state() -> AdvisorModeState:
    flag_path = get_advisor_mode_flag_path()
    override = _read_bool_flag(flag_path, "online")
    if override is not None:
        return AdvisorModeState(online=override, source="runtime_override", flag_path=flag_path)

    return AdvisorModeState(
        online=bool(settings.advisor_online_enabled),
        source="env_default",
        flag_path=flag_path,
    )


def is_advisor_online_enabled() -> bool:
    return get_advisor_mode_state().online


def set_advisor_online_enabled(online: bool) -> AdvisorModeState:
    _write_bool_flag(get_advisor_mode_flag_path(), "online", online)
    return get_advisor_mode_state()


def clear_advisor_mode_override() -> AdvisorModeState:
    get_advisor_mode_flag_path().unlink(missing_ok=True)
    return get_advisor_mode_state()
