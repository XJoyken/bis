# Branch Implementation Plan: `<branch-slug>`

- **Branch:** `feat/<slug>` (or `fix/<slug>`, `docs/<slug>`)
- **Author:** `<Name>`
- **Target Rubric IDs:** `[e.g., DEMO-01, DEMO-02]`
- **Status:** `IN_PROGRESS` | `READY_FOR_PR` | `MERGED`

## 1. Goal & Scope

- **Deliverable:** `[1-2 sentences describing exact user-visible or architectural outcome]`
- **Out of Scope:** `[Prevent scope creep]`

## 2. Files to Create / Modify

- `[path/to/file]` — `[purpose]`

## 3. Rubric Guardrail Impact

- **Schema / ER (`PRES-07`):** `[None | Update ER_DIAGRAM.md]`
- **Actors / RBAC (`PRES-06`, `DEMO-04`):** `[None | Update USE_CASE_DIAGRAM.md & RBAC_MATRIX.md]`
- **Locales (`DEMO-02`):** `[None | Keys added to all locale files]`
- **Seeds (`Offline Demo`):** `[None | Update idempotent seed data]`

## 4. Verification Checklist

- [ ] `python3 scripts/verify.py` passes
- [ ] Feature/unit/E2E tests pass
- [ ] Browser UI check completed (`0` console/5xx errors, all locales checked)

## 5. Session Handoff Notes (Conflict-Free Branch State)

- **Done so far:** `[bullet list]`
- **Next concrete step:** `[exact next engineering action]`
