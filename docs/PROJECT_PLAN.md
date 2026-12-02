# RV Brewing SFA — Project Plan & Task List

## 0. Scope confirmed with stakeholder

- Field capture: **dedicated offline-capable Android app** (connectivity in rural
  territories is unreliable, so the app must work fully offline and sync when signal
  returns).
- Hosting: **self-hosted** on a server/VPS RV Brewing or Kitindi controls (matches the
  current Dropbox/local-server working pattern).
- Initial scale: **small** — under 20 reps, a few hundred outlets. This shapes the
  plan: build for correctness and clean data modelling first; defer horizontal-scaling
  concerns (load balancing, sharding, read replicas) since a single small VPS comfortably
  handles this volume for years.

This plan is phased so that each phase produces something usable, rather than a single
big-bang launch.

---

## 1. Architecture overview

```
┌─────────────────────┐        ┌──────────────────────┐
│   Android App        │  HTTPS │   Backend API          │
│   (Flutter)           │◄──────►│   (Node.js/Express)     │
│   - offline SQLite     │  sync  │   - PostgreSQL + PostGIS│
│   - background sync    │        │   - JWT auth, RBAC      │
│   - camera/GPS          │        │   - report engine       │
└─────────────────────┘        └───────────┬──────────┘
                                             │
                        ┌────────────────────┼────────────────────┐
                        │                    │                    │
              ┌─────────▼────────┐ ┌─────────▼────────┐ ┌─────────▼────────┐
              │  Rep Dashboard     │ │ Manager Dashboard  │ │ C-Suite Dashboard  │
              │  (React, web)       │ │ (React, web)        │ │ (React, web)        │
              └────────────────────┘ └────────────────────┘ └────────────────────┘

              All three dashboards are one React app with role-based views/routes,
              sharing the same API and the SVG Kenya map component.

                        ┌─────────────────────────────┐
                        │  Local AI (Phase 4)           │
                        │  Ollama (self-hosted LLM)      │
                        │  RAG over Postgres via a small │
                        │  Python service                │
                        └─────────────────────────────┘
```

**Why this stack:**

| Layer | Choice | Why |
|---|---|---|
| Mobile app | **Flutter** | Single codebase, mature offline-first patterns (local SQLite + sync queue), good camera/GPS plugin support, and reuses Flutter knowledge from the earlier Tembelea app concept. Can extend to iOS later at low extra cost if needed. |
| Local mobile storage | **SQLite via `drift`** | Reps capture visits with zero signal; every write goes to local SQLite first, then a background sync worker pushes to the API when online. |
| Backend API | **Node.js + Express + TypeScript** | Matches the stack already specified in the existing CRM development plan, huge ecosystem, easy to host on a single VPS. |
| Database | **PostgreSQL + PostGIS extension** | Relational integrity for sales/collections data (this matters a lot — money and stock numbers must reconcile), and PostGIS gives proper geographic queries for GPS outlet locations and territory boundaries, beyond what a plain SVG map can do. |
| ORM / migrations | **Prisma** | Type-safe queries, auto-generated migrations, far gentler learning curve for someone without a deep SQL background than raw SQL or a heavier ORM. |
| Web dashboards | **React + Vite + Tailwind CSS** | Fast dev loop, and directly reuses the SVG Kenya map / drill-down work already built for the standalone dashboard project — that becomes one component inside this app instead of a separate tool. |
| Charts | **Recharts** | Simple, composable charts for trend lines, bar comparisons, target-vs-actual. |
| Auth | **JWT + refresh tokens, bcrypt password hashing** | Standard, well-documented, no external dependency required (important for self-hosted). |
| Reporting engine (legacy logic) | **Python microservice reusing `monthly_report_proper.py` logic** | The uploaded script already encodes real business logic (QTD quarter math, collection-rate thresholds, distributor churn detection, etc.) — rather than rewriting all of that in JS, it is refactored into callable functions and exposed via a small internal Python/FastAPI service the Node backend calls for Excel/PPTX exports. Nothing already built is thrown away. |
| Local AI (Phase 4) | **Ollama + a small RAG layer (Python/FastAPI)** | Runs entirely on RV Brewing's own server — no data goes to a third-party AI API, which matters for sales/financial data. |
| Hosting / orchestration | **Docker Compose on one VPS** (e.g. a DigitalOcean/Hetzner droplet, or an on-prem server) | Reproducible, easy backup (one `docker compose down` + volume snapshot), realistic for a 4-person team to operate without dedicated DevOps staff. |
| Reverse proxy / TLS | **Nginx + Let's Encrypt (Certbot)** | Free TLS certs, standard pattern for a single-VPS deployment. |
| CI | **GitHub Actions** | Lint + test on every push; optional auto-deploy to VPS via SSH on merge to `main`. |

---

## 2. Data model (initial design)

Core entities — this is the schema the Prisma migrations in Phase 1 will implement.

- **User** — id, name, phone, email, password_hash, role (`rep` / `regional_manager` /
  `national_manager` / `csuite` / `admin`), region_id, territory_id, active.
- **Region** — id, name (Central / Western Kenya / Eastern Kenya — matches existing
  `region_map` in the legacy script).
- **Territory** — id, name, region_id.
- **Outlet** — id, name, owner_contact_name, phone, outlet_type (bar/retail/wholesale/
  restaurant etc.), latitude, longitude, territory_id, assigned_rep_id, date_onboarded,
  status (active/dormant/closed).
- **Visit** — id, outlet_id, rep_id, visit_datetime, gps_lat, gps_lng (captured at
  check-in, to verify the rep was actually on-site), general_comments.
- **CompetitorObservation** — id, visit_id, competitor_brand, competitor_sku,
  shelf_facings, price_observed, promo_notes.
- **ShareOfShelf** — id, visit_id, our_facings, total_facings (computed % in the app).
- **DeliverySKU** — id, visit_id (or a separate Delivery record if a delivery can be
  logged without a full visit), sku_id, boxes_delivered, unit_value, line_total.
- **SKU** — id, name, category, unit_price (master list, matches `SKU_Data` sheet
  structure from the legacy script).
- **Collection** — id, outlet_id or distributor_id, rep_id, amount, payment_method
  (cash/M-Pesa/cheque), collection_datetime, reference_number.
- **Target** — id, rep_id, region_id, territory_id, year, month, sales_target,
  collection_target (mirrors `Rep_Data` / `Dealer_Data` sheets — this is what lets the
  new system reproduce every report the legacy script currently produces).
- **SyncLog** — id, device_id, user_id, entity_type, entity_id, synced_at, status
  (for debugging offline sync issues in the field).

This maps directly onto the four sheets your legacy script already consumes
(`Rep_Data`, `SKU_Data`, `Dealer_Data`, `Distributor_Collections`), so the historical
Excel data can be imported once as seed/history data (Phase 1 includes an import
script for this).

---

## 3. Phased task list

### Phase 0 — Foundations (1–2 weeks)
1. [x] Create private GitHub repository `rv-brewing-sfa` (created, `main` + `dev` pushed, CI configured).
2. [ ] Decide and provision the VPS (recommend starting with a modest box — 2 vCPU / 4GB
   RAM is plenty at this scale; DigitalOcean, Hetzner, or a local server are all fine).
3. [ ] Set up domain name + DNS (e.g. `sfa.rvbrewing.co.ke` or similar) pointing at the VPS.
4. [~] Install base tooling on the dev machine (Node.js, Docker, Python available; Flutter SDK pending for Phase 3) — see `docs/SETUP.md`.
5. [ ] Agree on the final field list for each capture screen with RV Brewing's sales
   management (outlet details, visit fields, SKU list, competitor brand list) —
   this avoids rework once the schema is built.

### Phase 1 — Backend & Database (2–3 weeks)
1. [x] Scaffold Node.js + Express + TypeScript project (`backend/`).
2. [x] Set up PostgreSQL + PostGIS via Docker Compose (`infra/docker/docker-compose.yml`).
3. [x] Define Prisma schema for all entities in §2 (plus `RefreshToken` and Odoo `ErpSyncJob` outbox); initial & refresh-token migrations generated.
4. [x] Build authentication: admin-only user creation (`/users`), login, JWT + rotating refresh token flow (`/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`), role-based access middleware.
5. [x] Build core REST API endpoints:
   - `Regions` & `SKUs` — master data CRUD (`/regions`, `/skus`).
   - `Outlets` — CRUD, filtering, Haversine geo-search (`/outlets/nearby`).
   - `Visits` — create (with nested competitor/share-of-shelf/server-priced delivery data), list, filter, detail.
   - `Collections` — create, list, aggregate summary with legacy action tiers (`/collections/summary`).
   - `Targets` — CRUD/upsert with regional scoping (`/targets`).
   - `Reports` — live MTD/QTD/YTD achievement, summary, and rolling 3-month churn endpoints (`/reports/achievement`, `/reports/summary`, `/reports/churn`); Python XLSX/PPTX export microservice (`/reports/export/:format`) deferred to Phase 2/export integration.
6. [x] Write legacy data import script (`scripts/import_legacy_excel.py`) and backend `POST /import/legacy-data` endpoint to load `master_sales_data.xlsx` into Postgres.
7. [x] API & unit tests (Jest + Supertest) for auth, RBAC, geo-search, visits, targets, reports, and legacy import (`backend/src/__tests__/`).
8. [x] API documentation via OpenAPI 3.0.3 / Swagger UI (`/docs` and `/docs.json`).

See [`docs/TESTING_AND_TRACKING.md`](TESTING_AND_TRACKING.md) for how to track progress and test all endpoints locally.

### Phase 2 — Web Dashboards (3–4 weeks, can overlap with Phase 3)
1. [x] Scaffold React + Vite + Tailwind project (`web-dashboard/`).
2. [x] Build shared component library: nav shell (`Layout`), role-based routing, auth screens + refresh-token session handling, KPI cards, and action-tier badges.
3. [x] **Rep dashboard (`/rep`)**: recent visit list, personal MTD/QTD/YTD performance vs target, SKU-level sell-through chart & breakdown, and outlet list with last-visit date & overdue status.
4. [x] **Regional/National manager dashboard (`/manager`)**: team roster performance table, region drill-down using the interactive SVG Kenya map, competitor intelligence & Share-of-Shelf rollup, and outlet coverage/visit-frequency compliance view.
5. [x] **C-suite dashboard (`/executive`)**: company-wide KPI summary, MTD/QTD/YTD & payment-method charts, quarterly growth vs prior-quarter baseline, distributor churn watch, and print/PDF + CSV snapshot export.
6. [x] Map component (`KenyaMap`): interactive SVG Kenya map wired to live regional achievement aggregates from `/reports/achievement` (colour-coded by achievement %, click to drill into a region).
7. [x] "Export like before" buttons (`Export XLSX` / `Export PPTX`): wired to `GET /reports/export/:format`, executing the workspace monthly report Python script (`scripts/monthly_report_generator.py` via `scripts/run_monthly_report.py`) to generate and download `Sales_Report_<Month>_<Year>.xlsx` and `Sales_Presentation_<Month>_<Year>.pptx`.
8. [x] **Team, Regions & Master Data Management (`/manage`)**: `national_manager` and `admin` can create/edit reps & regional managers, create/edit regions & territories, manage targets/SKUs, and trigger `POST /import/sync-master-excel` to sync `master_sales_data.xlsx`.
9. [x] **Role-Based Viewing & Comparisons**:
   - `csuite` & `national_manager`: global, regional, and individual rep drill-down (`/rep/:repId`).
   - `regional_manager`: detailed view of reps in their own region + all-regions comparison (`/manager`).
   - `rep`: own territory details (`/rep`) + company-wide peer comparison leaderboard (`/reports/rep-leaderboard`).

### Phase 3 — Mobile App (4–6 weeks, the largest phase)
1. [x] Scaffold Flutter project (`mobile-app/`), set up local SQLite schema (`drift`)
   mirroring the subset of entities reps need offline (Outlet, Visit, Collection, SKU,
   conflicts, cached performance, pending sync queue).
2. [x] Auth screen (login, stores JWT & refresh token securely via `flutter_secure_storage`, supports offline cached session).
3. [x] **Outlet management**: list/search assigned outlets, add new outlet (name, contact, photo,
   GPS captured via device location), edit outlet details (`Outlets` offline-first CRUD).
4. [x] **Visit capture flow**: check-in (GPS-stamped), competitor product entry, share-of-
   shelf entry (facings counter + % + shelf photo), general comments, all saved to local
   SQLite immediately.
5. [x] **Delivery & collections capture**: SKU picker with boxes delivered & estimated value, payment
   collection entry with method (`cash`, `mpesa`, `cheque`, `bank_transfer`) and reference number.
6. [x] **Background sync engine**: ordered push-then-pull queue (`SyncService`) with exponential
   backoff retries, `externalId` idempotency, conflict flagging for review (`SyncConflicts` +
   backend `SyncLog`), and persistent `SyncStatusBanner` indicator.
7. [x] **Rep's own performance view** inside the app (`PerformanceScreen` reading from cached
   `/sync/bootstrap` data so it works offline too) — MTD/QTD/YTD target vs actual & peer rank.
8. [ ] Field testing with 2–3 real reps in actual low-connectivity territories before
   wider rollout — this is the step most SFA rollouts skip and regret.
9. [ ] Play Store internal testing track → staged rollout to all reps.

### Phase 4 — Local AI Insights (2–4 weeks, after Phases 1–3 are stable and have real data)
1. Deploy **Ollama** on the VPS (or a separate box if the main server is resource-
   constrained), running a mid-size open model (e.g. Llama 3.1 8B or Mistral 7B —
   right-sized for a CPU-only small VPS; upgrade to a GPU box later if needed).
2. Build a small Python/FastAPI **RAG service**: turns natural-language questions
   ("Which territories are below 70% collection rate this quarter?") into safe,
   parameterised queries against Postgres (not raw SQL generation from the LLM —
   that's a safety and correctness risk; instead the LLM selects from a curated set
   of report functions/query templates and fills in parameters).
3. Add an "Ask" panel to the manager and C-suite dashboards wired to this service.
4. Add anomaly flagging: a scheduled job that runs the LLM over each period's data
   looking for outliers (e.g. a rep's numbers moving sharply against their territory's
   trend) and surfaces them as dashboard notifications.
5. Everything in this phase runs on RV Brewing's own infrastructure — no sales or
   financial data is sent to an external AI API.

### Odoo ERP Integration Track (can run alongside late Phase 2/3 or before Phase 4)
See [`docs/ODOO_INTEGRATION.md`](ODOO_INTEGRATION.md) for the full architecture and
entity mapping. Key milestones:
1. **Master Data Inbound (Phase A)**: Scheduled pull of `product.product` → `SKU` and
   `res.partner` (distributors/credit limits) → `Outlet` using `OdooJsonRpcClient`.
2. **Draft Orders & Payments Outbound (Phase B)**: Transactional outbox worker
   processing `ErpSyncJob` rows to push `Outlet`, `DeliverySKU` (`sale.order`), and
   `Collection` (`account.payment`) to Odoo idempotently.
3. **Reconciliation Pull (Phase C)**: Sync posted invoice/credit statuses from Odoo back
   into SFA dashboards.

### Phase 5 — Hardening & Handover (ongoing, starts alongside Phase 2)
1. Automated backups: nightly `pg_dump` to a separate volume/offsite location
   (critical for a self-hosted single-server setup — this is the step most likely to
   be skipped and most costly if it is).
2. Basic monitoring: uptime check + disk space alert (even a simple cron + WhatsApp/
   email alert is enough at this scale).
3. Write an **operations runbook**: how to deploy an update, how to restore from
   backup, how to add a new rep/user, how to reset a password.
4. User documentation: one-page quick guide for reps (in the app itself as a help
   screen) and one for managers.
5. Handover/training session with RV Brewing's sales management team.

---

## 4. Suggested realistic timeline

Given a small team (you + occasional help), roughly:

| Phase | Duration | Can start |
|---|---|---|
| 0 — Foundations | 1–2 weeks | Immediately |
| 1 — Backend & DB | 2–3 weeks | After Phase 0 |
| 2 — Web Dashboards | 3–4 weeks | After Phase 1 API is stable (can overlap with late Phase 3) |
| 3 — Mobile App | 4–6 weeks | After Phase 1 API is stable |
| 4 — Local AI | 2–4 weeks | After Phases 1–3 are live with real data |
| 5 — Hardening | Ongoing | Starts alongside Phase 2, never really "done" |

**Total to a usable v1 (Phases 0–3): roughly 3–4 months** of focused part-time work,
with the AI layer as a clearly separated Phase 4 add-on once the core system is proven
in the field. This sequencing matters: don't start Phase 4 on top of an unstable data
pipeline — the AI insights are only as good as the data feeding them.

---

## 5. Repository

A starter GitHub repository structure has been scaffolded (see the delivered files):

```
rv-brewing-sfa/
├── backend/
├── mobile-app/
├── web-dashboard/
├── infra/docker/
├── infra/nginx/
├── scripts/
├── docs/
└── .github/workflows/
```

See `docs/SETUP.md` for how to get each piece running locally, and `docs/DATA_DICTIONARY.md`
for the full field-by-field schema reference derived from your existing Excel structure.
