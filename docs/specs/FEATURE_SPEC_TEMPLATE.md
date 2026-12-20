# Feature Specification: `[F-XX] <Feature Name>`

- **Rubric IDs:** `[e.g., DEMO-01, DEMO-03]`
- **Owner Branch:** `feat/<slug>`
- **Actors Allowed:** `[e.g., User, Specialist, Admin — must match RBAC_MATRIX.md]`

## 1. User Problem & Outcome

- **As a** `<Actor>`, **I want to** `<action>`, **so that** `<measurable value>`.

## 2. Data & API Touchpoints

- **Entities Read/Written:** `[must match ER_DIAGRAM.md]`
- **Endpoints / Actions:**
  - `[METHOD /path]` — auth guard, input validation, expected response.

## 3. UI, i18n & Search Impact

- **New Locale Keys Namespace:** `[e.g., features.<slug>.* — add to ALL supported locales]`
- **Search Indexing (`DEMO-03`):** `[Yes/No — which fields are searchable?]`

## 4. Acceptance Criteria (Deterministic Pass/Fail)

- [ ] Happy-path E2E flow succeeds with seeded data.
- [ ] Unauthorized actor receives `401`/`403` (API) and clean redirect/guard (UI).
- [ ] Language switch updates every visible label, placeholder, toast, and validation error.
- [ ] `python3 scripts/verify.py` passes with zero warnings.
