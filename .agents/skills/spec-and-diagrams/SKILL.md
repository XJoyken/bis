---
name: spec-and-diagrams
description: Keep PRD, Mermaid ER diagram (PRES-07, 5+ entities with PK and FK), Use-Case diagram (PRES-06, 3+ actors and 5+ use cases), and RBAC matrix synchronized with actual database models and routes. Use when selecting the topic, changing DB schemas/migrations, or modifying user roles and features.
---

# Spec & Diagrams Synchronizer (`PRES-06`, `PRES-07`, `DEMO-04`)

Prevent architectural drift between documentation slides and the running codebase.

## Invariants to Enforce

1. **ER Diagram ([docs/architecture/ER_DIAGRAM.md](../../../docs/architecture/ER_DIAGRAM.md)):**
   - Must use valid Mermaid `erDiagram` syntax and set `Document Status: ACTIVE` once domain models exist.
   - Must contain **at least 5 domain/system entities**.
   - Every entity must explicitly mark its Primary Key (`PK`) and every relational reference must explicitly mark its Foreign Key (`FK`).
   - Entity names, column names, and relationships must match actual ORM models / SQL migrations 1-to-1.
2. **Use-Case Diagram ([docs/architecture/USE_CASE_DIAGRAM.md](../../../docs/architecture/USE_CASE_DIAGRAM.md)):**
   - Must use valid Mermaid `flowchart LR` syntax (Mermaid has no native UML `usecaseDiagram` keyword; keep actor nodes prefixed `ACT_` and use-case nodes prefixed `UC_`).
   - Must include **at least 3 distinct actors** and **at least 5 distinct use cases** covering core features, multi-entity search, language switching, and Admin CRUD.
3. **RBAC Matrix ([docs/architecture/RBAC_MATRIX.md](../../../docs/architecture/RBAC_MATRIX.md)) & PRD ([docs/specs/PRD.md](../../../docs/specs/PRD.md)):**
   - Keep roles in `RBAC_MATRIX.md` identical to actors in `USE_CASE_DIAGRAM.md` and authorization guards in code.
   - Ensure `PRD.md` lists **>= 6** end-to-end functionalities (`DEMO-01`) and **2–3** searchable entity types (`DEMO-03`).

## Verification

Run structural validation after every edit:
```bash
python3 scripts/checks/check-rubric-links.py
```
