# Product Requirements Document (PRD)

- **Document Status:** `TEMPLATE` *(change to `ACTIVE` once project topic is selected)*
- **Rubric Coverage:** `PRES-01..05`, `DEMO-01..04`

## 1. Project Identity (`PRES-01`, `PRES-02`)

- **Project Topic (`PRES-01`):** `[TBD — do not select until approved]`
- **Aim of the Project (`PRES-02`):** `[TBD — 1 concise sentence stating target users, core problem, and information system value]`

## 2. Measurable Objectives (`PRES-03` — strictly 3 to 5)

1. **OBJ-1:** `[TBD — maps to core domain workflow]`
2. **OBJ-2:** `[TBD — maps to multi-entity search & discovery]`
3. **OBJ-3:** `[TBD — maps to RBAC governance & admin CRUD]`
4. **OBJ-4:** `[TBD — maps to multilanguage UX (EN + RU/KK)]`
5. **OBJ-5 (optional):** `[TBD]`

## 3. Competitive Analysis (`PRES-04` — strictly 2 to 3 real competitors)

| Capability / Differentiator | Competitor 1: `[TBD]` | Competitor 2: `[TBD]` | Competitor 3: `[TBD]` | **Our System** |
| :--- | :---: | :---: | :---: | :---: |
| Localized UI (`EN` + `RU`/`KK`) | `[TBD]` | `[TBD]` | `[TBD]` | **Yes** |
| Cross-entity unified search | `[TBD]` | `[TBD]` | `[TBD]` | **Yes** |
| Role-based admin governance | `[TBD]` | `[TBD]` | `[TBD]` | **Yes** |
| Domain differentiator #1 | `[TBD]` | `[TBD]` | `[TBD]` | **Yes** |

## 4. SWOT Analysis (`PRES-05`)

| **Strengths (Internal +)** | **Weaknesses (Internal -)** |
| :--- | :--- |
| - `[TBD]` | - `[TBD]` |
| **Opportunities (External +)** | **Threats (External -)** |
| - `[TBD]` | - `[TBD]` |

## 5. Actors & Roles (`PRES-06`, `DEMO-04` — minimum 3 actors)

1. **Actor 1 (e.g., Guest / Public Visitor):** `[TBD]`
2. **Actor 2 (e.g., Authenticated Primary User):** `[TBD]`
3. **Actor 3 (e.g., Specialist / Manager / Moderator):** `[TBD]`
4. **Actor 4 (System Administrator):** Full CRUD & governance via Admin Panel.

## 6. Core Functionalities (`DEMO-01` — strictly >= 6 end-to-end features)

| # | Feature ID | Name | Primary Actor(s) | Touched Entities | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| 1 | `F-01` | Authentication & Session Management | All | `users`, `roles` | `[ ]` |
| 2 | `F-02` | User Profile & Preferences | Authenticated | `users` | `[ ]` |
| 3 | `F-03` | `[TBD Domain Feature 3]` | `[TBD]` | `[TBD]` | `[ ]` |
| 4 | `F-04` | `[TBD Domain Feature 4]` | `[TBD]` | `[TBD]` | `[ ]` |
| 5 | `F-05` | `[TBD Domain Feature 5]` | `[TBD]` | `[TBD]` | `[ ]` |
| 6 | `F-06` | `[TBD Domain Feature 6]` | `[TBD]` | `[TBD]` | `[ ]` |
| 7 | `F-07` | Multi-Entity Search (`DEMO-03`, 2–3 entities) | All / Auth | `[TBD 2-3 entities]` | `[ ]` |
| 8 | `F-08` | Admin Panel CRUD & RBAC (`DEMO-04`) | Admin | All managed entities | `[ ]` |

## 7. Multilanguage & Search Contracts (`DEMO-02`, `DEMO-03`)

- **Supported Locales (`>= 2`):** `[TBD: e.g., en, ru, kk]` — `0` hardcoded UI strings, 100% key parity.
- **Searchable Entity Types (`2–3`):** `1. [TBD]`, `2. [TBD]`, `3. [TBD]`.
