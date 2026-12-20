---
name: e2e-demo-verifier
description: Execute live headless browser and E2E verification of all 25-point Project Demonstration requirements (6+ features, language switching, 2-3 entity search, RBAC admin CRUD, zero console/network errors). Use after implementing UI flows or before milestone sign-off.
---

# E2E Live Demo Verifier (`DEMO-01` .. `DEMO-04` — 25 Points)

Verify the running local application in a real browser rather than relying solely on static reading or unit mocks.

## Tooling Routing by Agent

- **Antigravity:** Delegate live UI walkthroughs to the built-in `browser` subagent (or inspect network/console via `chrome-devtools` MCP when debugging failures).
- **OpenAI Codex CLI:** Use the configured headless `playwright` MCP (`--browser chromium --headless --isolated`) or run the project's Playwright E2E suite via CLI.

## Mandatory 5-Gate Verification Matrix

1. **Boot & Seed Cleanly:**
   Start the local server against a freshly seeded database (`demo-seed-ops`) and attach console + network listeners.
2. **Gate 1 — Multilanguage Switch (`DEMO-02`, 5 pts):**
   Toggle through every supported locale (`en`, `ru`/`kk`) on landing, dashboard, and admin screens. Verify all visible labels translate cleanly with `0` raw translation keys (e.g., `nav.title`) exposed.
3. **Gate 2 — Multi-Entity Search (`DEMO-03`, 5 pts):**
   Submit seeded search queries and confirm accurate results appear across **2 to 3 distinct entity types**, plus clean empty-state handling for unmatched queries.
4. **Gate 3 — Core >= 6 Functionalities (`DEMO-01`, 10 pts):**
   Execute **at least 6** end-to-end user journeys with real state mutation and persistence across page reload.
5. **Gate 4 — Admin Panel CRUD & RBAC (`DEMO-04`, 5 pts):**
   - Attempt navigating to `/admin` (and calling admin API endpoints) while logged in as a non-admin (`user` / `specialist`) -> confirm hard `403` / redirect guard.
   - Log in as `admin` -> execute **Create**, **Read**, **Update**, and **Delete** operations and confirm DB state updates.
6. **Gate 5 — Zero Runtime Errors:**
   Fail verification if any uncaught `pageerror`, `console.error`, unhandled promise rejection, or HTTP `5xx` occurs during Gates 1–4.
