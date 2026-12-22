# Hosting StratOS on `bis.xjoyken.dev` via Docker & Cloudflare Tunnel

This runbook explains how to self-host the complete **StratOS** stack (React SPA + FastAPI API + PostgreSQL 16 + bundled FRED macro dataset + deterministic offline advisor fallback) behind a **Cloudflare Tunnel** on **`https://bis.xjoyken.dev`**.

The same Docker Compose configuration runs identically on a **Windows PC** (Docker Desktop + PowerShell) and on **macOS** (OrbStack or Docker Desktop), enabling quick failover between machines without opening router ports or configuring TLS certificates manually.

---

## 1. Architecture Overview

```text
Browser (https://bis.xjoyken.dev)
        │  TLS terminated at Cloudflare Edge
        ▼
Cloudflare Zero Trust Tunnel
        │  Outbound encrypted connection from host (no open inbound ports)
        ▼
stratos-cloudflared  (cloudflare/cloudflared:latest)
        │  Docker internal bridge network -> http://app:8000
        ▼
stratos-app          (FastAPI + Uvicorn + built React SPA from /app/frontend/dist)
        │  Docker internal bridge network -> postgresql+psycopg://...@db:5432/stratos
        ▼
stratos-postgres     (postgres:16-alpine, persistent volume stratos_pgdata)
```

Key files:
- [Dockerfile](../../Dockerfile) — multi-stage build (Stage 1 builds `frontend/dist` with Node 22; Stage 2 installs Python 3.12 backend dependencies via `uv` and serves both `/api/v1/*` and the React SPA).
- [docker-compose.yml](../../docker-compose.yml) — base PostgreSQL 16 service (`db`) shared with local development (`make db-up` / `make dev`).
- [docker-compose.prod.yml](../../docker-compose.prod.yml) — layered hosting overlay adding `app` (bound to `127.0.0.1:8000` on the host) and `cloudflared`.
- [.env.example](../../.env.example) — template for local environment variables (copy to `.env`, which is gitignored).

---

## 2. One-Time Cloudflare Zero Trust Setup

Perform these steps once in the **Cloudflare Zero Trust Dashboard** for the `xjoyken.dev` zone:

1. Open **Cloudflare Zero Trust** -> **Networks** -> **Tunnels** -> **Create a tunnel**.
2. Choose **Cloudflared** as the connector type, name the tunnel (for example, `stratos-bis`), and click **Save tunnel**.
3. On the **Install and run a connector** screen, copy the **Tunnel Token** (the long string passed after `--token` in the Docker command). Save it securely — you will put it into `.env` as `CLOUDFLARE_TUNNEL_TOKEN`.
4. Open the **Public Hostname** tab -> **Add a public hostname**:
   - **Subdomain:** `bis`
   - **Domain:** `xjoyken.dev`
   - **Path:** *(leave blank)*
   - **Service Type:** `HTTP`
   - **URL:** `app:8000`
5. Click **Save hostname**. Cloudflare automatically creates the proxied CNAME DNS record for `bis.xjoyken.dev`.

> **Important:** Use `app:8000` (not `localhost:8000`) as the Service URL because `cloudflared` runs inside Docker and reaches the FastAPI container by its Compose service name `app`.

---

## 3. Deploy on Windows PC (PowerShell + Docker Desktop)

### Prerequisites
- [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop/) installed and running (WSL 2 backend enabled).
- Git for Windows installed.

### Step-by-Step Setup

1. Clone the repository (or pull the latest branch) in PowerShell:
   ```powershell
   git clone https://github.com/XJoyken/bis.git
   cd bis
   ```

2. Create `.env` from `.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```

3. Generate a cryptographically random `JWT_SECRET` in PowerShell:
   ```powershell
   $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); ([BitConverter]::ToString($b) -replace '-', '').ToLower()
   ```

4. Edit `.env` (for example, `notepad .env`) and set at minimum:
   ```dotenv
   JWT_SECRET=<paste-generated-random-secret>
   CORS_ORIGINS=https://bis.xjoyken.dev,http://localhost:8000,http://127.0.0.1:8000
   CLOUDFLARE_TUNNEL_TOKEN=<paste-cloudflare-tunnel-token>
   ```
   *(Optional: also set `POSTGRES_PASSWORD` before the first start if you want a custom database password, or add `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` for an external Decision Advisor model; leaving `LLM_*` blank automatically uses the offline deterministic advisor.)*

5. Test locally first without starting the public tunnel (optional):
   ```powershell
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build db app
   Invoke-RestMethod http://127.0.0.1:8000/health
   ```
   Open `http://127.0.0.1:8000` in a browser to verify login, dashboard, and language toggle.

6. Start the full hosted stack including Cloudflare Tunnel:
   ```powershell
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   ```

7. Verify containers and tunnel status:
   ```powershell
   docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
   docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail=50 app cloudflared
   ```
   Open **`https://bis.xjoyken.dev`** in your browser. On first boot, the backend automatically initializes PostgreSQL tables and seeds all demo companies, accounts, anomalies, scenarios, and reports.

### Day-2 Operations on Windows (PowerShell)

- **Update after `git pull`:**
  ```powershell
  git pull
  docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
  ```
- **Follow live logs:**
  ```powershell
  docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f --tail=100
  ```
- **Reset demo database to a clean seeded state:**
  ```powershell
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app python -m app.db.seed --reset
  ```
- **Toggle quick demo login panel live (no restart, zero downtime):**
  ```powershell
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app python -m app.cli.demo_login off
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app python -m app.cli.demo_login on
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app python -m app.cli.demo_login status
  ```
  *(Or with Python installed on the host: `python scripts/demo_login.py off` / `on` / `status`. Persists across restarts in the `stratos_state` volume.)*
- **Toggle Decision Advisor online/offline mode live (defaults to `offline`, zero downtime):**
  ```powershell
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app python -m app.cli.advisor_mode online
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app python -m app.cli.advisor_mode offline
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app python -m app.cli.advisor_mode status
  ```
  *(Or with Python installed on the host: `python scripts/advisor_mode.py online` / `offline` / `status`. Reports are generated manually on button click and cached.)*
- **Stop hosting (preserves PostgreSQL data volume):**
  ```powershell
  docker compose -f docker-compose.yml -f docker-compose.prod.yml down
  ```

---

## 4. Deploy on macOS (Fallback or Local Test)

### Prerequisites
- OrbStack (`orb start`) or Docker Desktop running.

### Commands

1. Copy `.env.example` to `.env` if you do not have one yet, then set `JWT_SECRET`, `CORS_ORIGINS`, and `CLOUDFLARE_TUNNEL_TOKEN`:
   ```bash
   cp .env.example .env
   openssl rand -hex 32
   ```

2. Local Docker verification without tunnel (`http://127.0.0.1:8000`):
   ```bash
   make host-local
   curl -fsS http://127.0.0.1:8000/health
   ```

3. Start the full hosted stack with Cloudflare Tunnel (`https://bis.xjoyken.dev`):
   ```bash
   make host-up
   ```

4. Inspect logs or stop the stack:
   ```bash
   make host-logs
   make host-down
   ```

5. Reset demo data inside the running container:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml exec app python -m app.db.seed --reset
   ```

6. Toggle quick demo login live on the hosted site (instant, zero downtime):
   ```bash
   make host-demo-off
   make host-demo-on
   make host-demo-status
   ```

7. Toggle Decision Advisor online/offline mode live (defaults to `offline`, manual generation + caching):
   ```bash
   make host-advisor-online
   make host-advisor-offline
   make host-advisor-status
   ```

---

## 5. Switching / Failover Between Windows PC and macOS

Cloudflare Tunnel allows reusing the same `CLOUDFLARE_TUNNEL_TOKEN` on your fallback machine so `https://bis.xjoyken.dev` keeps working with zero DNS changes.

### Recommended Clean Handoff
1. **Stop the old host** (so Cloudflare does not split traffic between two separate local PostgreSQL databases):
   - On Windows (PowerShell):
     ```powershell
     docker compose -f docker-compose.yml -f docker-compose.prod.yml down
     ```
   - Or on macOS:
     ```bash
     make host-down
     ```
2. **Start the new host** with the same `CLOUDFLARE_TUNNEL_TOKEN` in its `.env`:
   - On macOS:
     ```bash
     make host-up
     ```
   - Or on Windows (PowerShell):
     ```powershell
     docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
     ```
3. Verify `https://bis.xjoyken.dev/health` returns `{"status":"ok","service":"stratos-backend","database":"postgresql"}`.

### Database State Note
Each machine maintains its own local `stratos_pgdata` Docker volume. For demo usage, the fallback host automatically seeds the full demo dataset on startup. If you want to copy exact database state from one machine to the other (works identically in **Windows PowerShell** and **macOS/Linux** without shell redirection or UTF-16 encoding issues):

```bash
# Export on the source machine (PowerShell or bash/zsh)
docker compose exec -T db pg_dump -U stratos -d stratos --clean --if-exists -f /tmp/stratos_backup.sql
docker compose cp db:/tmp/stratos_backup.sql ./stratos_backup.sql
docker compose exec -T db rm -f /tmp/stratos_backup.sql

# Import on the destination machine after `db` is running (PowerShell or bash/zsh)
docker compose cp ./stratos_backup.sql db:/tmp/stratos_backup.sql
docker compose exec -T db psql -U stratos -d stratos -v ON_ERROR_STOP=1 -f /tmp/stratos_backup.sql
docker compose exec -T db rm -f /tmp/stratos_backup.sql
```

*(Never commit `stratos_backup.sql` or `.env` to Git.)*

---

## 6. Troubleshooting

- **Port `8000` already in use:** Stop `make dev` / `make dev-backend` before running `make host-up` / `make host-local`, or set `STRATOS_APP_PORT=8080` in `.env` (this changes only the host loopback port; the tunnel still targets `http://app:8000` internally).
- **Port `5432` already in use (for example, local PostgreSQL installed on Windows):** Set `STRATOS_PG_PORT=5433` in `.env` (this changes only the host loopback port; `stratos-app` still connects to `db:5432` over the Docker bridge). If customizing `POSTGRES_PASSWORD`, stick to alphanumeric/hyphen/underscore characters so `DATABASE_URL` does not require URL-encoding.
- **`502 Bad Gateway` on `https://bis.xjoyken.dev`:**
  1. Confirm the Cloudflare Public Hostname points to `HTTP` -> `app:8000` (not `localhost:8000`).
  2. Check container health with `docker compose -f docker-compose.yml -f docker-compose.prod.yml ps` — wait until `stratos-app` reports `(healthy)`.
  3. Inspect logs: `docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail=50 app cloudflared`.
- **`cloudflared` restarts in a loop:** Verify `CLOUDFLARE_TUNNEL_TOKEN` is populated in `.env` with no extra quotes or spaces.
- **Keep local `make dev` working:** `docker-compose.yml` is unchanged, so `make db-up` and `make dev` continue to work normally when `app` is stopped.
