# Entity-Relationship Diagram (`PRES-07`)

- **Document Status:** `TEMPLATE` *(switch to `ACTIVE` once domain schema is finalized; `check-rubric-links.py` enforces invariants when `ACTIVE`)*
- **Exam Invariant:** Minimum **5 entities** with explicit **`PK`** and **`FK`** annotations, 100% synchronized with database migrations/models.

## Mermaid ER Diagram

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigns"
    USERS ||--o{ DOMAIN_ENTITY_A : "creates"
    DOMAIN_ENTITY_A ||--o{ DOMAIN_ENTITY_B : "contains"
    USERS ||--o{ AUDIT_LOGS : "triggers"

    ROLES {
        uuid id PK
        string code UK
        string name
    }

    USERS {
        uuid id PK
        uuid role_id FK
        string email UK
        string password_hash
        string full_name
        string preferred_locale
        timestamp created_at
    }

    DOMAIN_ENTITY_A {
        uuid id PK
        uuid owner_id FK
        string title
        string status
        timestamp created_at
    }

    DOMAIN_ENTITY_B {
        uuid id PK
        uuid entity_a_id FK
        string summary
        timestamp updated_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string action
        string target_type
        string target_id
        timestamp created_at
    }
```

## Entity & Key Inventory

| # | Table / Entity | Primary Key (`PK`) | Foreign Keys (`FK`) | Searchable (`DEMO-03`)? | Admin CRUD (`DEMO-04`)? |
| :---: | :--- | :--- | :--- | :---: | :---: |
| 1 | `roles` | `id` | — | No | Read |
| 2 | `users` | `id` | `role_id -> roles.id` | `[TBD]` | Yes |
| 3 | `domain_entity_a` | `id` | `owner_id -> users.id` | `[TBD]` | Yes |
| 4 | `domain_entity_b` | `id` | `entity_a_id -> domain_entity_a.id` | `[TBD]` | Yes |
| 5 | `audit_logs` | `id` | `actor_id -> users.id` | `[TBD]` | Read |
