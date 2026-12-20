#!/usr/bin/env python3
"""Deterministic i18n locale key-parity & empty-translation checker (DEMO-02)."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]

CANDIDATE_DIRS = [
    "frontend/locales",
    "locales",
    "messages",
    "i18n/locales",
    "i18n/messages",
    "public/locales",
    "src/locales",
    "src/messages",
    "src/i18n/locales",
    "src/i18n/messages",
    "frontend/src/locales",
    "frontend/messages",
    "web/locales",
    "web/messages",
]


def flatten_json(obj: Any, prefix: str = "") -> dict[str, str]:
    out: dict[str, str] = {}
    if isinstance(obj, dict):
        for k, v in obj.items():
            key = f"{prefix}.{k}" if prefix else str(k)
            out.update(flatten_json(v, key))
    elif isinstance(obj, list):
        for idx, v in enumerate(obj):
            key = f"{prefix}[{idx}]"
            out.update(flatten_json(v, key))
    else:
        out[prefix] = "" if obj is None else str(obj)
    return out


def discover_locale_root() -> Path | None:
    override = os.environ.get("I18N_DIR")
    if override:
        p = (REPO_ROOT / override).resolve()
        return p if p.is_dir() else None
    for rel in CANDIDATE_DIRS:
        p = REPO_ROOT / rel
        if p.is_dir():
            return p
    return None


def load_locales(root: Path) -> tuple[dict[str, dict[str, str]], list[str]]:
    errors: list[str] = []
    locales: dict[str, dict[str, str]] = {}

    direct_jsons = sorted(p for p in root.glob("*.json") if p.is_file())
    if direct_jsons:
        for jf in direct_jsons:
            lang = jf.stem
            try:
                data = json.loads(jf.read_text(encoding="utf-8"))
                locales[lang] = flatten_json(data)
            except Exception as exc:
                errors.append(f"{jf.relative_to(REPO_ROOT)}: invalid JSON ({exc})")
        return locales, errors

    # Namespace layout: <root>/<lang>/*.json
    for sub in sorted(p for p in root.iterdir() if p.is_dir() and not p.name.startswith(".")):
        ns_files = sorted(sub.glob("*.json"))
        if not ns_files:
            continue
        merged: dict[str, str] = {}
        for jf in ns_files:
            try:
                data = json.loads(jf.read_text(encoding="utf-8"))
                merged.update(flatten_json(data, jf.stem))
            except Exception as exc:
                errors.append(f"{jf.relative_to(REPO_ROOT)}: invalid JSON ({exc})")
        locales[sub.name] = merged

    return locales, errors


def main() -> int:
    root = discover_locale_root()
    if root is None:
        print("[SKIP] check-i18n-parity: no locale directory yet (awaiting application stack initialization).")
        return 0

    locales, errors = load_locales(root)
    if errors:
        print("[FAIL] check-i18n-parity:")
        for e in errors:
            print(f"  - {e}")
        return 1

    if len(locales) < 2:
        print(
            f"[FAIL] check-i18n-parity: found {len(locales)} locale(s) in "
            f"'{root.relative_to(REPO_ROOT)}'; DEMO-02 requires >= 2 languages."
        )
        return 1

    langs = sorted(locales.keys())
    base_lang = "en" if "en" in locales else langs[0]
    base_keys = set(locales[base_lang].keys())

    if not base_keys:
        print(f"[FAIL] check-i18n-parity: base locale '{base_lang}' has 0 keys.")
        return 1

    parity_errors: list[str] = []
    for lang, kv in sorted(locales.items()):
        keys = set(kv.keys())
        missing = sorted(base_keys - keys)
        extra = sorted(keys - base_keys)
        if missing:
            sample = ", ".join(missing[:5])
            parity_errors.append(f"locale '{lang}' missing {len(missing)} key(s) vs '{base_lang}' (e.g. {sample})")
        if extra:
            sample = ", ".join(extra[:5])
            parity_errors.append(f"locale '{lang}' has {len(extra)} extra key(s) vs '{base_lang}' (e.g. {sample})")
        for k, val in kv.items():
            stripped = val.strip()
            if not stripped or stripped.upper() in {"TODO", "TBD", "FIXME"}:
                parity_errors.append(f"locale '{lang}' key '{k}' has empty or placeholder value '{val}'")

    if parity_errors:
        print("[FAIL] check-i18n-parity:")
        for e in parity_errors:
            print(f"  - {e}")
        return 1

    print(
        f"[PASS] check-i18n-parity: {len(locales)} locales ({', '.join(langs)}) "
        f"in 100% parity across {len(base_keys)} keys."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
