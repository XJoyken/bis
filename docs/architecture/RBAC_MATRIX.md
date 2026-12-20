# Role-Based Access Control (RBAC) Matrix (`DEMO-04`)

- **Document Status:** `TEMPLATE` *(switch to `ACTIVE` once roles and resources are finalized)*
- **Security Invariant:** Every permission cell below MUST be enforced **both** in server-side API/middleware (`401`/`403`) **and** in UI navigation/controls. Client-only hiding fails `DEMO-04`.

## Permission Matrix (`C` = Create, `R` = Read, `U` = Update, `D` = Delete, `own` = owner-scoped)

| Resource / Surface | `guest` | `user` | `specialist` | `admin` |
| :--- | :---: | :---: | :---: | :---: |
| Public Landing & Language Switcher (`DEMO-02`) | `R` | `R` | `R` | `R` |
| Multi-Entity Search (`DEMO-03`) | `R (public)` | `R` | `R` | `R (all)` |
| Own Profile & Preferences | `—` | `R, U (own)` | `R, U (own)` | `R, U (own)` |
| Domain Entity A (`[TBD]`) | `R (public)` | `C, R, U (own)` | `R, U` | `C, R, U, D` |
| Domain Entity B (`[TBD]`) | `—` | `C, R (own)` | `C, R, U` | `C, R, U, D` |
| **Admin Panel (`/admin/*`, `DEMO-04`)** | `401 -> /login` | `403Denied` | `403Denied` | **`C, R, U, D`** |
| Users & Role Assignments | `—` | `—` | `—` | `C, R, U, D` |

## Demo Seed Test Accounts (`demo-seed-ops` Contract)

Populate exact seeded credentials here (local demo passwords only, never production secrets) so either presenter can switch roles in `< 5 seconds` during the offline defense:

| Role | Demo Email / Login | Seeded Password | Demo Verification Purpose |
| :--- | :--- | :--- | :--- |
| `admin` | `admin@demo.local` | `[TBD by seed script]` | Full Admin Panel CRUD (`DEMO-04`) |
| `specialist` | `staff@demo.local` | `[TBD by seed script]` | Specialist workflow + verify `/admin` blocks non-admin |
| `user` | `user@demo.local` | `[TBD by seed script]` | Core 6+ end-user features (`DEMO-01..03`) |
