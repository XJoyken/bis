# Project Milestone Status (Main Baseline Only)

> **Conflict-Prevention Rule:** Update this file **ONLY** on milestone transitions (topic lock, stack lock, epic completion). Track active branch WIP in `docs/plans/<branch-slug>.md` and personal notes in `docs/handoff/LOCAL_NOTES.md` (gitignored). Keep **<= 60 lines**.

## Snapshot

- **Current Phase:** `M0 — Workspace Initialized (Awaiting Topic & Stack Selection)`
- **Project Topic (`PRES-01`):** `TBD`
- **Tech Stack (`ADR-002`):** `TBD`
- **Supported Locales (`DEMO-02`):** `TBD (target: en + ru/kk)`
- **Verified Rubric Score:** `0 / 40 pts` (`Presentation: 0/15`, `Live Demo: 0/25`)

## Milestone Checklist

- [x] **M0:** Repository workspace, CI pipeline, Git hooks, and exam rubric docs initialized
- [ ] **M1:** Topic selected, `PRD.md` (`PRES-01..05`), `ER_DIAGRAM.md` (`PRES-07`), `USE_CASE_DIAGRAM.md` (`PRES-06`), and `RBAC_MATRIX.md` moved to `ACTIVE`
- [ ] **M2:** Stack scaffolded + `scripts/verify_app.py` wired into CI + DB schema & idempotent seeds (`demo-seed-ops`)
- [ ] **M3:** Core `>= 6` functionalities (`DEMO-01`) + multi-entity search (`DEMO-03`)
- [ ] **M4:** Admin Panel CRUD & RBAC (`DEMO-04`) + 100% i18n parity (`DEMO-02`)
- [ ] **M5:** Full offline E2E audit (`e2e-demo-verifier` + `exam-rubric-auditor` = `40/40`) & slide deck export (`presentation-pack-builder`)

## Next Milestone Action

1. Select and approve project topic (reference catalog: [docs/exam/REFERENCE_TOPICS.md](../exam/REFERENCE_TOPICS.md)) and choose stack (`ADR-002`) on branch `docs/m1-topic-and-specs`.
