---
name: i18n-guard
description: Enforce Multilanguage Support (DEMO-02, 5 pts) including zero hardcoded user-facing UI strings, 100% locale key parity across 2+ languages, and persistent language switching. Use whenever creating or modifying UI components, pages, forms, toasts, validation messages, or locale files.
---

# i18n Guard (`DEMO-02` — 5 Points)

Guarantee consistent translation across **at least 2 languages** (e.g., `en` + `ru` or `kk`) with zero untranslated UI leaks.

## Non-Negotiable Rules

1. **Zero Hardcoded User-Facing Text:**
   Route every visible heading, button label, nav item, table header, input placeholder, empty state, badge, toast, confirmation modal, and validation error through the active i18n translation helper.
2. **Simultaneous Multi-Locale Updates:**
   Whenever adding, renaming, or removing a translation key, update **every** supported locale dictionary in the same edit. Never leave `TODO`, empty strings `""`, or English placeholders inside non-English locale files.
3. **Dynamic Formatting & Pluralization:**
   Format dates, numbers, currencies, and counts using locale-aware formatters or parameterized translation keys (`{count}`) rather than string concatenation.
4. **Persistent Switcher UX:**
   Ensure the language switcher is reachable from both guest and authenticated layouts, updates UI state without losing user context, and persists selection across reloads/navigation.

## Verification Workflow

1. Scan modified UI files with `rg` for raw string literals in JSX/HTML templates, attributes (`placeholder=`, `title=`, `aria-label=`), and form schemas.
2. Run deterministic key-parity verification:
   ```bash
   python3 scripts/checks/check-i18n-parity.py
   ```
3. Confirm layout does not overflow or clip on longer Russian/Kazakh translations (especially buttons, navbar links, and Admin table headers).
