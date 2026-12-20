---
name: demo-seed-ops
description: Design and maintain idempotent database seed scripts, one-command DB reset utilities, multilingual demo records, and quick-login test accounts for all RBAC roles. Use when setting up persistence, auth, search data, or offline exam demo preparation.
---

# Demo Seed & Offline Readiness Ops

The final exam is an **offline 180-minute live presentation**. The demo must never stall on manual sign-up forms, empty tables, or external API timeouts.

## Core Requirements

1. **Idempotent Seed & One-Command Reset:**
   - Running the seed command twice in a row must succeed without duplicate-key crashes (`upsert` or deterministic clean-and-seed).
   - Provide a single deterministic reset+seed entrypoint (e.g., `make seed-reset` or stack equivalent) that restores a pristine demo state in `< 10 seconds`.
2. **Pre-Seeded Role Accounts (`>= 3` Actors):**
   - Create ready-to-use demo accounts for every role in [docs/architecture/RBAC_MATRIX.md](../../../docs/architecture/RBAC_MATRIX.md) (e.g., `admin@demo.local`, `staff@demo.local`, `user@demo.local`) and document credentials in `RBAC_MATRIX.md` (and optional dev-mode quick-login pills if appropriate).
3. **Search-Ready & Multilingual Demo Dataset (`DEMO-02`, `DEMO-03`):**
   - Seed realistic, domain-authentic records across all **2–3 searchable entity types** so live search queries immediately showcase rich results in English and Russian/Kazakh.
4. **100% Offline Determinism:**
   - Do not load demo avatars, fonts, icons, or AI responses exclusively from external URLs without local assets or deterministic offline fallback mode.

## Verification

Run the reset+seed command twice consecutively and verify row counts remain stable and login works for every seeded role.
