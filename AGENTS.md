# AGENTS.md — RV Brewing SFA Platform

Guidance and operating rules for AI coding agents and developers working in `rv-brewing-sfa`.

---

## 1. Non-Negotiable Workflow Rules

1. **Verify Before Committing:**
   Run the full backend and frontend verification checks and confirm zero TypeScript, lint, test, or build errors before committing:
   ```bash
   cd backend && DATABASE_URL="postgresql://sfa_user:changeme@localhost:5432/rv_brewing_sfa?schema=public" npx prisma validate && npm run lint && npm run build && npm test
   cd ../web-dashboard && npm run build
   ```
   If Python scripts under `scripts/` were modified, also run:
   ```bash
   python3 -m py_compile scripts/import_legacy_excel.py scripts/sync_master_excel.py scripts/run_monthly_report.py scripts/monthly_report_generator.py
   ```
   *(The working monthly report generator script is `scripts/monthly_report_generator.py`.)*

2. **Restart Dev Servers After Every Fix or Phase:**
   After completing any fix or phase, restart both the backend (`rv-brewing-sfa-backend` in `backend/`, port `4001`) and frontend (`rv-brewing-sfa-web-dashboard` in `web-dashboard/`, port `5173`) dev servers when local database/runtime dependencies are ready, and confirm both are running and reachable for user testing:
   - Backend health: `GET http://localhost:4001/health` → `{"status":"ok"}`
   - Swagger UI: `http://localhost:4001/docs`
   - Web dashboard: `http://localhost:5173`
   *(Note: If you prefer Vite on port `3001`, configure `server: { port: 3001 }` in `web-dashboard/vite.config.ts`.)*

3. **No Secrets in Git:**
   Never commit `.env`, `.env.local`, `*.env`, credentials, tokens, API keys, or private keys. Keep `.env.example` files strictly placeholder-only, and always inspect `git status` before staging and committing.

4. **Clarify Before Acting:**
   Always ask clarifying questions whenever requirements, scope, permissions, or edge cases are ambiguous before commencing on any task. Do not make unverified assumptions when a quick clarification would avoid rework.

---

## 2. Project Architecture & Layout

| Directory | Purpose | Stack |
|---|---|---|
| `backend/` | REST API, auth, RBAC, reporting, legacy import, Odoo adapter | Node 20+, Express 4, TypeScript, Prisma 5, PostgreSQL/PostGIS, Zod, Jest + Supertest |
| `web-dashboard/` | Role-based web dashboards (Rep / Manager / C-suite) | React 18, Vite 5, TypeScript, Tailwind CSS, Recharts |
| `mobile-app/` | Offline-first field capture app (Phase 3) | Flutter, Drift (SQLite), Geolocator, Provider |
| `scripts/` | Historical data import & migration tools | Python 3 (`pandas`, `openpyxl`, `requests`) |
| `infra/` | Container orchestration & reverse proxy | Docker Compose (`postgis/postgis:16-3.4`), Nginx |
| `docs/` | Architecture, data dictionary, setup, Odoo & testing guides | Markdown |

---

## 3. Local Development Environment & Ports

- **Port `4000` conflict:** Port `4000` is occupied by another local project on this machine. Keep `PORT=4001` in `backend/.env` and `VITE_API_URL=http://localhost:4001` in `web-dashboard/.env`.
- **Database:** Local PostgreSQL `rv_brewing_sfa` owned by `sfa_user` (or Docker PostGIS mapped via `DB_PORT=5433` in `infra/docker/docker-compose.yml` if local `5432` is already in use).
- **Seeded Dev Admin (dev only):** Phone `0700000000` / Password `changeme123`. Always change in production.
- **Browser:** The user's default browser is **Vivaldi** — do not assume Chrome DevTools remote debugging (`/home/kitindi/.config/google-chrome/DevToolsActivePort`) is available.

---

## 4. Git & CI Workflow

- **Branching model:**
  - `main` — protected, always deployable. **Never commit directly to `main`.**
  - `dev` — integration branch.
  - `feature/<short-name>` — branch off `dev`, open a PR into `dev`, then merge `dev` → `main` once verified.
- **GitHub CLI / Auth:** `gh` CLI is not installed and HTTPS push credentials are not cached in agent shells. Commit locally on the feature branch and provide `git push -u origin <branch>` for the user to push.
- **CI (`.github/workflows/ci.yml`):** Runs on pushes/PRs to `main` and `dev` — executes `npm ci`, `prisma generate`, `prisma migrate deploy` (against PostGIS 16), `npm run lint`, `npm run build`, and `npm test` for `backend/`, plus `npm ci` and `npm run build` for `web-dashboard/`.

---

## 5. Backend & Data Conventions

- **Async & Validation:** Wrap every Express async route handler with `asyncHandler` (`backend/src/middleware/errorHandler.ts`) and validate all `req.body` and `req.query` inputs with Zod schemas. Avoid `any` in TypeScript.
- **Security & RBAC:**
  - Enforce `requireAuth` and `requireRole(...)` plus tenant/region scoping (`rep` → own records; `regional_manager` → `regionId`; `national_manager` / `csuite` / `admin` → national).
  - Never return `passwordHash` in any API response.
  - Keep `JWT_SECRET` and `JWT_REFRESH_SECRET` strict in production (`backend/src/config/env.ts`).
- **Pricing & Precision:**
  - Compute `DeliverySKU.unitValue` and `lineTotal` server-side from the `SKU` table — never trust client-supplied prices.
  - Convert Prisma `Decimal` fields with `Number(...)` in API responses before sending JSON to the frontend.
- **Routing & Migrations:**
  - Always declare static sub-routes (e.g., `/outlets/nearby`) **before** parameterized routes (`/:id`).
  - Never edit applied Prisma migrations (`20261201000000_init`, `20261201000100_add_refresh_tokens`); add new incremental migrations instead.
  - Update `backend/src/docs/openapi.ts` whenever routes or request/response shapes change.
- **Legacy Report Parity:** Preserve quarter baselines and collection/churn thresholds in `backend/src/lib/reportMath.ts` per `docs/DATA_DICTIONARY.md`.

---

## 6. Odoo ERP Integration Guidelines

- **Decoupled Outbox Pattern:** Mobile and field capture endpoints (`POST /visits`, `POST /collections`, `POST /outlets`) must commit to PostgreSQL immediately and enqueue `ErpSyncJob` rows asynchronously — never block field sync on Odoo uptime.
- **Idempotency & Mapping:** Preserve `externalId`, `erpSyncStatus`, `erpSyncedAt`, and `ErpSyncJob.idempotencyKey` so retries never duplicate `sale.order` or `account.payment` records in Odoo.
- **Isolation & Safety:** Keep Odoo JSON-RPC client logic inside `backend/src/integrations/odoo/`. Keep `ODOO_ENABLED="false"` by default unless explicitly configured.

---

## 7. Key Reference Documentation

- [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md) — Phased roadmap and checklist
- [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md) — Entity schema and legacy metric rules
- [docs/ODOO_INTEGRATION.md](docs/ODOO_INTEGRATION.md) — Odoo ERP architecture, mapping, and rollout
- [docs/SETUP.md](docs/SETUP.md) — Local environment setup
- [docs/GITHUB_SETUP.md](docs/GITHUB_SETUP.md) — Branching and repository setup
- [docs/TESTING_AND_TRACKING.md](docs/TESTING_AND_TRACKING.md) — Progress tracking and interactive testing in Vivaldi
