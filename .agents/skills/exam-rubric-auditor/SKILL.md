---
name: exam-rubric-auditor
description: Audit repository docs, diagrams, locales, seeds, and features against the 40-point exam rubric in docs/exam/RUBRIC_CHECKLIST.md. Use before milestone transitions, final demo rehearsals, or when asked for readiness scoring.
---

# Exam Rubric Auditor (`40 Points`)

Evaluate actual repository evidence against [docs/exam/RUBRIC_CHECKLIST.md](../../../docs/exam/RUBRIC_CHECKLIST.md). Never award points for placeholders, `TBD` sections, or mock-only UI controls.

## Procedure

1. **Run Deterministic Checks First:**
   Execute `python3 scripts/verify.py` (and `python3 scripts/verify_app.py` if present). Record any failing check as a hard blocker.
2. **Audit Presentation Criteria (`PRES-01` .. `PRES-07`, 15 pts):**
   - Inspect [docs/specs/PRD.md](../../../docs/specs/PRD.md) and [docs/presentation/SLIDE_DECK_MAP.md](../../../docs/presentation/SLIDE_DECK_MAP.md):
     - `PRES-01` Topic & `PRES-02` Aim are specific and non-template.
     - `PRES-03` lists **3 to 5** measurable objectives mapped to implemented features.
     - `PRES-04` compares **2 to 3** real named competitors across concrete capabilities.
     - `PRES-05` provides domain-specific 4-quadrant SWOT entries.
   - Inspect [docs/architecture/USE_CASE_DIAGRAM.md](../../../docs/architecture/USE_CASE_DIAGRAM.md) (`PRES-06`): `Status: ACTIVE`, **>= 3 actors**, **>= 5 use cases**, matches actual RBAC roles.
   - Inspect [docs/architecture/ER_DIAGRAM.md](../../../docs/architecture/ER_DIAGRAM.md) (`PRES-07`): `Status: ACTIVE`, **>= 5 entities**, explicit `PK` and `FK` fields matching real DB schema/migrations.
3. **Audit Live Demonstration Criteria (`DEMO-01` .. `DEMO-04`, 25 pts):**
   - `DEMO-01` (**10 pts**): Count distinct end-to-end implemented functionalities (must be **>= 6** with real persistence/logic).
   - `DEMO-02` (**5 pts**): Verify **>= 2 locales**, `check-i18n-parity.py` green, runtime language switcher wired, and zero hardcoded UI strings in views/components.
   - `DEMO-03` (**5 pts**): Verify search queries **2–3 distinct entity types** on backend/data layer and renders grouped/clean results.
   - `DEMO-04` (**5 pts**): Verify Admin Panel implements full **Create, Read, Update, Delete** and enforces server-side + UI RBAC (`401`/`403` for non-admin roles).
4. **Check Offline Defense Readiness:**
   Confirm idempotent local seed script and quick-login test accounts exist for all roles without requiring external internet connectivity.

## Required Output Format

Return a concise scorecard:
- **Presentation Readiness:** `X / 15 pts` (status per `PRES-01..07` with file links)
- **Live Demo Readiness:** `Y / 25 pts` (status per `DEMO-01..04` with file links)
- **Total Verified Score:** `(X + Y) / 40 pts`
- ** prioritized Blockers:** Exact files/commands needed to close remaining gaps.
