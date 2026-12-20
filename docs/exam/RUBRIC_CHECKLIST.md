# Exam Rubric Checklist (40 Points Total)

> **Source of Truth:** Extracted verbatim from `docs/exam/raw/Exam Requirements.docx`.
> **Course:** Basics of Information Systems (School of Information Technologies and Engineering, Bachelor's, Fall 2026–2027)
> **Instructor:** Smaiyl Assel Maralbaikyzy
> **Format:** Offline project presentation (180 minutes, ID verification, **English language**)

## Scoring Summary

| Section | Max Points | Mandatory Items | Target Status |
| :--- | :---: | :---: | :---: |
| **1. Presentation** | **15** | 7 required slide blocks (`PRES-01` .. `PRES-07`) | `PENDING` |
| **2. Project Demonstration** | **25** | 4 live working blocks (`DEMO-01` .. `DEMO-04`) | `PENDING` |
| **Total** | **40** | **11 graded acceptance gates** | **0 / 40** |

---

## Part 1: Presentation Criteria (15 Points)

All 7 items must appear in the final English presentation slides and match the implemented codebase.

| ID | Criterion | Acceptance Gate (Pass / Fail) | Repo Evidence Link | Status |
| :--- | :--- | :--- | :--- | :---: |
| `PRES-01` | **Project Topic** | Clear, specific topic title aligned with Information Systems scope; consistent across slides, PRD, and app header. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[ ]` |
| `PRES-02` | **Aim of the Project** | Single concise problem-solving goal statement (what system is built, for whom, and what core value it delivers). | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[ ]` |
| `PRES-03` | **Objectives (min 3–5)** | **3 to 5** concrete, measurable objectives that map directly to implemented demo features. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[ ]` |
| `PRES-04` | **Competitive Analysis (2–3 competitors)** | Structured comparison matrix against **2–3 real competitors** across concrete functional differentiators. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[ ]` |
| `PRES-05` | **SWOT Analysis** | Specific 4-quadrant **Strengths, Weaknesses, Opportunities, Threats** grounded in actual architecture and domain. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[ ]` |
| `PRES-06` | **Use-Case Diagram** | Valid diagram with **>= 3 distinct actors** and **>= 5 use cases**, matching actual RBAC roles and implemented flows. | [USE_CASE_DIAGRAM.md](../architecture/USE_CASE_DIAGRAM.md) | `[ ]` |
| `PRES-07` | **ER Diagram** | Valid relational diagram with **>= 5 entities** and explicit **PK** and **FK** annotations matching actual DB schema/migrations. | [ER_DIAGRAM.md](../architecture/ER_DIAGRAM.md) | `[ ]` |

---

## Part 2: Live Project Demonstration Criteria (25 Points)

Must run reliably in an **offline / local classroom setup** without external network fragility, console errors, or manual DB tinkering during defense.

| ID | Criterion | Points | Acceptance Gate (Pass / Fail) | Repo Evidence Link | Status |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `DEMO-01` | **More than 5 Functionalities** | **10** | **>= 6 distinct, end-to-end working functionalities** (e.g., Auth, User Profile, Messaging, File Upload, Notifications, AI Assistant, Payment flow, Progress Tracking). Stub/mock-only buttons fail. | [PRD.md](../specs/PRD.md), [STATUS.md](../handoff/STATUS.md) | `[ ]` |
| `DEMO-02` | **Multilanguage Support** | **5** | **>= 2 languages** (e.g., `en` + `ru` or `kk`), working runtime language switcher, **0 hardcoded UI strings**, 100% locale key parity (`check-i18n-parity.py`), persistent layout integrity. | [PRD.md](../specs/PRD.md) | `[ ]` |
| `DEMO-03` | **Search Functionality** | **5** | Accurate real-time or query-based search returning results across **2–3 distinct entity types** with clean filtering/grouping UI and seeded multilingual test records. | [PRD.md](../specs/PRD.md) | `[ ]` |
| `DEMO-04` | **Admin Panel** | **5** | Working **CRUD** (Create, Read, Update, Delete), strict **Role-Based Access Control (RBAC)** enforced on both UI and backend/API (`403`/redirect for non-admin roles), clean layout. | [RBAC_MATRIX.md](../architecture/RBAC_MATRIX.md) | `[ ]` |

---

## Operational Defense Invariants (Offline Exam Readiness)

- **Offline Boot & Seed:** Project boots locally and resets/seeds realistic demo records + quick-login accounts for all `>= 3` actors in one deterministic command (`demo-seed-ops` skill).
- **Zero Runtime Errors:** All `DEMO-01..04` flows pass headless browser verification (`e2e-demo-verifier` skill) with `0` uncaught JS exceptions and `0` HTTP `5xx` responses.
