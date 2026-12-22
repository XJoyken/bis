# Exam Rubric Checklist (40 Points Total) — StratOS

> **Source of Truth:** Extracted verbatim from `docs/exam/raw/Exam Requirements.docx`.
> **Course:** Basics of Information Systems (School of Information Technologies and Engineering, Bachelor's, Fall 2026–2027)
> **Instructor:** Smaiyl Assel Maralbaikyzy
> **Format:** Offline project presentation (180 minutes, ID verification, **English language**)

## Scoring Summary

| Section | Max Points | Mandatory Items | Verified Readiness |
| :--- | :---: | :---: | :---: |
| **1. Presentation** | **15** | 7 required slide blocks (`PRES-01` .. `PRES-07`) | **15 / 15 VERIFIED** |
| **2. Project Demonstration** | **25** | 4 live working blocks (`DEMO-01` .. `DEMO-04`) | **25 / 25 VERIFIED** |
| **Total** | **40** | **11 graded acceptance gates** | **40 / 40 DEFENSE READY** |

---

## Part 1: Presentation Criteria (15 Points)

All 7 items are documented in English, synchronized with the codebase, and mapped 1-to-1 in [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md).

| ID | Criterion | Acceptance Gate (Pass / Fail) | Repo Evidence Link | Status |
| :--- | :--- | :--- | :--- | :---: |
| `PRES-01` | **Project Topic** | StratOS — ML-Driven Executive & Decision Support System (ESS/DSS). | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-02` | **Aim of the Project** | Single concise problem-solving goal statement in English. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-03` | **Objectives (min 3–5)** | 5 concrete measurable objectives (`OBJ-1..5`) mapped directly to implemented features. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-04` | **Competitive Analysis (2–3 competitors)** | Feature comparison matrix vs Tableau, Microsoft Power BI, and Anaplan. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-05` | **SWOT Analysis** | Concrete 4-quadrant Strengths, Weaknesses, Opportunities, Threats matrix. | [PRD.md](../specs/PRD.md), [SLIDE_DECK_MAP.md](../presentation/SLIDE_DECK_MAP.md) | `[x]` |
| `PRES-06` | **Use-Case Diagram** | Valid Mermaid diagram with **3 actors** (`executive`, `analyst`, `admin`) and **17 use cases** across 3 role access tiers. | [USE_CASE_DIAGRAM.md](../architecture/USE_CASE_DIAGRAM.md) | `[x]` |
| `PRES-07` | **ER Diagram** | Valid Mermaid `erDiagram` with **11 entities** and explicit **PK** and **FK** annotations synced with SQLAlchemy models. | [ER_DIAGRAM.md](../architecture/ER_DIAGRAM.md) | `[x]` |

---

## Part 2: Live Project Demonstration Criteria (25 Points)

Verified offline end-to-end via `pytest` (`72 passed`, transactional rollback isolation) and headless Playwright E2E (`make e2e` — `7/7 passed`, `0` console errors, `0` HTTP `5xx`).

| ID | Criterion | Points | Acceptance Gate (Pass / Fail) | Repo Evidence Link | Status |
| :--- | :--- | :---: | :--- | :--- | :---: |
| `DEMO-01` | **More than 5 Functionalities** | **10** | **11 end-to-end working functionalities:** Auth/RBAC & 1-Click Demo Login, KPI Dashboard & Multi-Level Drill-Down, Competitor & FRED Macro Overlay, ML Anomaly Detection & Triage, `scikit-learn` Forecasting (`MAPE`/`MAE`/`R2`), What-If Simulator, Hybrid Decision Advisor (pluggable LLM + offline engine), Strategic Reports Export (author delete ownership) & CSV Import, Grouped Global Search, Admin Panel CRUD, Bilingual UI & API Errors. | [PRD.md](../specs/PRD.md), [TASK_BOARD.md](../plans/TASK_BOARD.md) | `[x]` |
| `DEMO-02` | **Multilanguage Support** | **5** | English (`en`) + Russian (`ru`) across **10 modular namespaces (839 keys in 100% parity)** plus localized server API error messages, `0` hardcoded UI strings, persisted across login & page reloads, verified at `1280x720` projector resolution. | [PRD.md](../specs/PRD.md) | `[x]` |
| `DEMO-03` | **Search Functionality** | **5** | Global search across **4 entity types** (`Companies`, `Anomalies`, `Scenarios`, `Reports`) with grouped category sections, filter chips, live hit counts, Cyrillic stemming, role-filtered draft reports, highlighted snippets, and exact record deep-links. | [WP-04-search-admin-rbac.md](../plans/WP-04-search-admin-rbac.md) | `[x]` |
| `DEMO-04` | **Admin Panel** | **5** | Full CRUD across **4 tabs** (Users & Roles, Companies/Competitors, Macro Indicators & Alert Thresholds Create/Edit/Delete, Audit Log & 1-Click Demo DB Reset), strict backend `403 Forbidden` + UI guard for non-admins. | [RBAC_MATRIX.md](../architecture/RBAC_MATRIX.md), [WP-04-search-admin-rbac.md](../plans/WP-04-search-admin-rbac.md) | `[x]` |

---

## Operational Defense Verification Log

- **Offline Seed & Reset:** `make seed-reset` applies Alembic migrations (`TIMESTAMPTZ`) and restores 2,592 financial rows (2021–2026), 288 FRED macro points, 6 anomalies, 3 scenarios, 3 reports, and 3 demo accounts in `< 1.5s`.
- **Automated Verification:** `python3 scripts/verify.py` (`ruff`, `72 pytest`, `tsc`, `eslint`, code-split `vite build`, `839-key i18n parity`) + `make e2e` (`7/7 Playwright gates`, `0` console/5xx errors).
