# Use-Case Diagram (`PRES-06`)

- **Document Status:** `TEMPLATE` *(switch to `ACTIVE` once domain actors and flows are finalized; `check-rubric-links.py` enforces invariants when `ACTIVE`)*
- **Exam Invariant:** Minimum **3 distinct actors** (`ACT_*`) and **5+ use cases** (`UC_*`), rendered in valid Mermaid `flowchart LR` syntax.

## Mermaid Use-Case Diagram

```mermaid
flowchart LR
    subgraph Actors["Actors (>= 3)"]
        ACT_GUEST["Guest Visitor"]
        ACT_USER["Authenticated User"]
        ACT_STAFF["Domain Specialist / Moderator"]
        ACT_ADMIN["Administrator"]
    end

    subgraph System["Information System Boundary (>= 5 Use Cases)"]
        UC_SWITCH_LANG(["UC-01: Switch UI Language (EN / RU / KK)"])
        UC_SEARCH(["UC-02: Search Across 2-3 Entity Types"])
        UC_AUTH_PROFILE(["UC-03: Authenticate & Manage Profile"])
        UC_CORE_WORKFLOW(["UC-04: Execute Core Domain Workflow"])
        UC_STAFF_REVIEW(["UC-05: Review / Process Domain Records"])
        UC_ADMIN_CRUD(["UC-06: Manage Entities & Roles (Admin CRUD)"])
    end

    ACT_GUEST --> UC_SWITCH_LANG
    ACT_GUEST --> UC_SEARCH
    ACT_USER --> UC_SWITCH_LANG
    ACT_USER --> UC_SEARCH
    ACT_USER --> UC_AUTH_PROFILE
    ACT_USER --> UC_CORE_WORKFLOW
    ACT_STAFF --> UC_AUTH_PROFILE
    ACT_STAFF --> UC_STAFF_REVIEW
    ACT_ADMIN --> UC_AUTH_PROFILE
    ACT_ADMIN --> UC_ADMIN_CRUD
```

## Actor-to-Use-Case Traceability

| Node ID | Type | Label | Mapped Feature / Rubric Gate |
| :--- | :--- | :--- | :--- |
| `ACT_GUEST` | Actor | Guest Visitor | Public browsing, i18n, public search |
| `ACT_USER` | Actor | Authenticated User | Core domain functionalities (`DEMO-01`) |
| `ACT_STAFF` | Actor | Domain Specialist / Moderator | Role-differentiated workflow (`DEMO-01`, `DEMO-04`) |
| `ACT_ADMIN` | Actor | Administrator | Admin Panel CRUD & RBAC (`DEMO-04`) |
| `UC_SWITCH_LANG` | Use Case | Switch UI Language | `DEMO-02` |
| `UC_SEARCH` | Use Case | Multi-Entity Search | `DEMO-03` |
| `UC_AUTH_PROFILE` | Use Case | Authenticate & Manage Profile | `DEMO-01` |
| `UC_CORE_WORKFLOW` | Use Case | Core Domain Workflow | `DEMO-01` |
| `UC_STAFF_REVIEW` | Use Case | Specialist Review Flow | `DEMO-01` |
| `UC_ADMIN_CRUD` | Use Case | Admin Panel CRUD & RBAC | `DEMO-04` |
