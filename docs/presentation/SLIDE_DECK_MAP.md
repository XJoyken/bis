# Presentation & Live Demo Traceability Map (`40 Points`)

- **Exam Format:** Offline Project Presentation (180 min session, **English language**, ID required)
- **Purpose:** Maps every mandatory slide (`15 pts`) and live demo segment (`25 pts`) directly to verified repository artifacts so slides never drift from code.

## Part 1: Mandatory 7 Presentation Slides (`15 Points`)

| Slide # | Rubric ID | Mandatory Slide Title | Source Artifact in Repo | Verification Gate |
| :---: | :--- | :--- | :--- | :--- |
| **1** | `PRES-01` | **Project Topic** (& Team Members) | [PRD.md](../specs/PRD.md) §1 | Matches deployed local app title & domain |
| **2** | `PRES-02` | **Aim of the Project** | [PRD.md](../specs/PRD.md) §1 | Single crisp problem-to-value goal statement |
| **3** | `PRES-03` | **Objectives** (`3–5` items) | [PRD.md](../specs/PRD.md) §2 | 3–5 measurable bullets, each proven in live demo |
| **4** | `PRES-04` | **Competitive Analysis** (`2–3` competitors) | [PRD.md](../specs/PRD.md) §3 | Feature matrix comparing 2–3 named competitors vs our app |
| **5** | `PRES-05` | **SWOT Analysis** | [PRD.md](../specs/PRD.md) §4 | Concrete 4-quadrant matrix (no generic filler) |
| **6** | `PRES-06` | **Use-Case Diagram** (`>= 3` actors, `5+` UCs) | [USE_CASE_DIAGRAM.md](../architecture/USE_CASE_DIAGRAM.md) | High-contrast export; matches actual RBAC roles |
| **7** | `PRES-07` | **ER Diagram** (`>= 5` entities, `PK` & `FK`) | [ER_DIAGRAM.md](../architecture/ER_DIAGRAM.md) | High-contrast export; matches actual DB migrations |

## Part 2: Live Offline Demo Runbook (`25 Points`)

| Step | Rubric ID | Weight | What to Show Live on Screen | Seed Account / Input |
| :---: | :--- | :---: | :--- | :--- |
| **D1** | `DEMO-02` | **5 pts** | Toggle language switcher (`EN <-> RU/KK`) across landing & authenticated views; show consistent translated UI. | Guest -> `user@demo.local` |
| **D2** | `DEMO-03` | **5 pts** | Execute search query returning accurate grouped results across **2–3 entity types**; click into results. | Seeded multilingual keywords |
| **D3** | `DEMO-01` | **10 pts** | Walk through **>= 6 distinct end-to-end features** (auth, profile, core workflows, notifications/uploads/etc.). | `user@demo.local` & `staff@demo.local` |
| **D4** | `DEMO-04` | **5 pts** | Show `403`/redirect when `user`/`specialist` visits `/admin`; log in as `admin@demo.local` and execute full **Create, Read, Update, Delete (CRUD)**. | `staff@demo.local` -> `admin@demo.local` |

## Pre-Defense Offline Checklist (Night Before & 15 Min Before)

- [ ] Disable Wi-Fi locally and verify app boots, authenticates, searches, switches locales, and performs Admin CRUD 100% offline.
- [ ] Run seed reset command (`demo-seed-ops`) to guarantee clean, deterministic demo data.
- [ ] Export presentation deck to local **PDF + PPTX** backup files.
