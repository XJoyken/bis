# WP-05: Full-Stack Playwright E2E Verification & Presentation Defense Pack

- **Branch:** `chore/e2e-demo-and-slides`
- **Depends On:** `WP-01`, `WP-02`, `WP-03`, `WP-04` (all merged to `main`)
- **Can Run In Parallel With:** None (final integration & defense gate)
- **Target Rubric IDs:** All `PRES-01..07` (15 pts) + All `DEMO-01..04` (25 pts) = `40 / 40`

## 1. Exact Scope & Non-Goals

### In Scope
- Implement headless Playwright E2E smoke test (`frontend/e2e/demo-smoke.spec.ts`) executing the full offline exam walkthrough end-to-end against live local backend + frontend:
  1. Quick Demo Login for `executive`, `analyst`, and `admin`.
  2. Live language switching (`en <-> ru`) across Login, Dashboard, Search, and Admin with `0` untranslated key leaks (`DEMO-02`).
  3. Core functionalities smoke across Dashboard drill-down, Competitors macro overlay, Anomaly scan/triage, ML Forecast run, What-If simulation, Decision Advisor brief, Report export (`DEMO-01`).
  4. Global search across all 4 entity types (`DEMO-03`).
  5. RBAC verification (`analyst` blocked from `/admin` with `403`, `admin` executes CRUD + Demo DB Reset, `DEMO-04`).
  6. Strict assertion of `0` console errors, `0` uncaught `pageerror`, and `0` HTTP `5xx` responses.
- Run `exam-rubric-auditor` and `presentation-pack-builder` to mark all 11 criteria `[x]` in `docs/exam/RUBRIC_CHECKLIST.md`, finalize `docs/presentation/SLIDE_DECK_MAP.md` speaker notes, and update `docs/handoff/STATUS.md` to `40 / 40 pts`.

### Non-Goals (Strictly Out of Scope)
- Do NOT introduce new unrequested product features; restrict code changes strictly to E2E tests, bug fixes uncovered during E2E, and final rubric/presentation docs.

## 2. File Ownership Boundaries

### Allowed Files (Whitelist)
- `frontend/e2e/**`
- `frontend/playwright.config.ts`
- `docs/exam/RUBRIC_CHECKLIST.md`
- `docs/presentation/SLIDE_DECK_MAP.md`
- `docs/handoff/STATUS.md`
- `docs/plans/TASK_BOARD.md`
- Targeted bug fixes in any module if uncovered by E2E

### Do Not Touch
- `docs/exam/raw/**`

## 3. Exact Verification Commands & Contract

```bash
make seed-reset
python3 scripts/verify.py
npm --prefix frontend run e2e
```

## 4. UI & i18n Keys Checklist

- Audit every page visually in both `en` and `ru` at `1440x900` and `1280x720` (projector resolution) to confirm zero clipped Russian labels or broken chart layouts.

## 5. Definition of Done

- [ ] `npm --prefix frontend run e2e` passes 100% locally offline (`0` console errors, `0` HTTP `5xx`).
- [ ] `exam-rubric-auditor` confirms **40 / 40 points** (`15/15` Presentation + `25/25` Live Demo).
- [ ] `python3 scripts/verify.py` passes cleanly and `docs/handoff/STATUS.md` reflects `M5 — Defense Ready`.
