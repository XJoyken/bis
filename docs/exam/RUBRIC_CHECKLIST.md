# Exam Rubric Checklist (40 Points Total) — StratOS

> **Source of Truth:** Extracted verbatim from `docs/exam/raw/Exam Requirements.docx`.
> **Course:** Basics of Information Systems (School of Information Technologies and Engineering, Bachelor's, Fall 2026–2027)
> **Instructor:** Smaiyl Assel Maralbaikyzy
> **Format:** Offline project presentation (180 minutes, ID verification, **English language**)

## Scoring Summary

| Section | Max Points | Mandatory Items | Current Phase 1 Status |
| :--- | :---: | :---: | :---: |
| **1. Presentation** | **15** | 7 required slide blocks (`PRES-01` .. `PRES-07`) | `DOCS ACTIVE (Ready for Slide Deck)` |
| **2. Project Demonstration** | **25** | 4 live working blocks (`DEMO-01` .. `DEMO-04`) | `FOUNDATION READY (WP-01..04 Pending)` |
| **Total** | **40** | **11 graded acceptance gates** | **Phase 1 Complete -> WP-01..05** |

---

## Part 1: Presentation Criteria (15 Points)

All 7 items must appear in the final English presentation slides and match the implemented codebase.

| ID | Criterion | Acceptance Gate (Pass / Fail) | Repo Evidence Link | Status |
| :--- | :--- | :--- | :--- | :---: |
| `PRES-01` | **Project Topic** | StratOS — AI-Augmented Executive & Decision Support System (ESS/DSS). | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-02` | **Aim of the Project** | Single concise problem-solving goal statement in English. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-03` | **Objectives (min 3–5)** | 5 concrete measurable objectives (`OBJ-1..5`) mapped to demo features. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-04` | **Competitive Analysis (2–3 competitors)** | Feature comparison matrix vs Tableau, Microsoft Power BI, and Anaplan. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-05` | **SWOT Analysis** | Concrete 4-quadrant Strengths, Weaknesses, Opportunities, Threats matrix. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-06` | **Use-Case Diagram** | Valid Mermaid diagram with **3 actors** (`executive`, `analyst`, `admin`) and **11 use cases**. | [USE_CASE_DIAGRAM.md](../architecture/USE_CASE_DIAGRAM.md) | `[x]` |
| `PRES-07` | **ER Diagram** | Valid Mermaid `erDiagram` with **11 entities** and explicit **PK** and **FK** annotations synced with SQLAlchemy models. | [ER_DIAGRAM.md](../architecture/ER_DIAGRAM.md) | `[x]` |

---

## Part 2: Live Project Demonstration Criteria (25 Points)

Must run reliably in an **offline / local classroom setup** without external network fragility, console errors, or manual DB tinkering during defense.

| ID | Criterion | Points | Acceptance Gate (Pass / Fail) | Repo Evidence Link | Status |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `DEMO-01` | **More than 5 Functionalities** | **10** | 11 planned end-to-end features: Auth/RBAC (`Phase 1`), KPI Dashboard & Drill-down + Competitor/Macro (`WP-01`), Anomaly Detection & Triage + Reports/CSV (`WP-02`), ML Forecasting + What-If Simulator + Decision Advisor (`WP-03`). | [PRD.md](../specs/PRD.md), [TASK_BOARD.md](../plans/TASK_BOARD.md) | `[ ]` |
| `DEMO-02` | **Multilanguage Support** | **5** | English (`en`) + Russian (`ru`) via modular `frontend/locales/{en,ru}/*.json`, runtime language switcher, `0` hardcoded UI strings, 100% key parity (`check-i18n-parity.py`). | [PRD.md](../specs/PRD.md) | `[ ]` |
| `DEMO-03` | **Search Functionality** | **5** | Accurate global search across **4 entity types** (`Companies`, `Anomalies`, `Scenarios`, `Reports`) with entity filters and direct jump links (`WP-04`). | [WP-04-search-admin-rbac.md](../plans/WP-04-search-admin-rbac.md) | `[ ]` |
| `DEMO-04` | **Admin Panel** | **5** | Full CRUD across 4 tabs (Users/Roles, Companies, Macro/Thresholds, Audit Log + 1-Click DB Reset), strict backend `403` + UI guard for non-admins (`WP-04`). | [RBAC_MATRIX.md](../architecture/RBAC_MATRIX.md), [WP-04-search-admin-rbac.md](../plans/WP-04-search-admin-rbac.md) | `[ ]` |

---

## Operational Defense Invariants (Offline Exam Readiness)

- **Offline Boot & Seed:** `make seed-reset` restores 6 years of financial data, bundled FRED macro CSV, anomalies, scenarios, reports, and 3 demo accounts in `< 2 seconds` locally.
- **Zero Runtime Errors:** Final `WP-05` Playwright E2E smoke test verifies `DEMO-01..04` with `0` console errors and `0` HTTP `5xx` responses.
