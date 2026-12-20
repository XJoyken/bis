---
name: presentation-pack-builder
description: Build, audit, and synchronize the 7 mandatory English presentation slides (15 pts) and offline live demo runbook in docs/presentation/SLIDE_DECK_MAP.md. Use after locking the project topic or when preparing final presentation slides and speaker notes.
---

# Presentation Pack Builder (`PRES-01` .. `PRES-07` — 15 Points)

Assemble concise, defense-ready English slide content in [docs/presentation/SLIDE_DECK_MAP.md](../../../docs/presentation/SLIDE_DECK_MAP.md) backed 100% by implemented repository evidence.

## Mandatory 7-Slide Quality Gates

1. **Slide 1 — Project Topic (`PRES-01`):** Exact title matching `PRD.md` and running application header.
2. **Slide 2 — Aim of the Project (`PRES-02`):** One sharp sentence (`Verb + Target System + Target Audience + Core Measurable Benefit`).
3. **Slide 3 — Objectives (`PRES-03`):** Strictly **3 to 5** concrete engineering/functional objectives; every objective must correspond to an actual feature shown in the live demo.
4. **Slide 4 — Competitive Analysis (`PRES-04`):** Comparison table of **2 to 3 real competitors** vs. our system across 4–6 concrete criteria (including localization, unified search, RBAC, and core domain differentiator).
5. **Slide 5 — SWOT Analysis (`PRES-05`):** Honest, technically grounded 4-quadrant matrix (e.g., offline-first/RBAC strengths, MVP scope boundaries as weaknesses, realistic expansion opportunities, domain/operational threats).
6. **Slide 6 — Use-Case Diagram (`PRES-06`):** Rendered directly from [docs/architecture/USE_CASE_DIAGRAM.md](../../../docs/architecture/USE_CASE_DIAGRAM.md) (`>= 3` actors, `>= 5` use cases, readable font size at projector distance).
7. **Slide 7 — ER Diagram (`PRES-07`):** Rendered directly from [docs/architecture/ER_DIAGRAM.md](../../../docs/architecture/ER_DIAGRAM.md) (`>= 5` entities with clearly visible `PK` and `FK` badges).

## Sync & Rehearsal Check

- Cross-check slide claims against `exam-rubric-auditor` output so zero unimplemented features are promised on slides.
- Update the 5-minute live demo script in `SLIDE_DECK_MAP.md` with exact seeded logins and search keywords.
