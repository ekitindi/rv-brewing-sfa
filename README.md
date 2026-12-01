# RV Brewing — Sales Force Automation (SFA) Platform

A self-hosted Sales Force Automation system for RV Brewing, covering:

1. **Sales Force capture** — offline-capable Android app for reps to log outlet visits,
   competitor intelligence, share-of-shelf, deliveries, and collections.
2. **Reporting & Analytics** — role-based web dashboards (Rep / Regional & National
   Manager / C-suite) with a live regional map, replacing the current static
   Excel/PPTX report runner with an always-current interactive system.
3. **Odoo ERP Integration (ready)** — decoupled outbox schema (`ErpSyncJob`) and typed
   JSON-RPC adapter (`backend/src/integrations/odoo/`) for syncing SKUs, partners,
   sales orders, and collections with Odoo without blocking field sync.
4. **Local AI insights (Phase 4)** — a self-hosted LLM (via Ollama) that can answer
   natural-language questions over the sales data and flag anomalies, with no data
   leaving RV Brewing's own server.

See [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) for the full task list, architecture,
and phased delivery plan, [`docs/SETUP.md`](docs/SETUP.md) for local development setup,
and [`docs/ODOO_INTEGRATION.md`](docs/ODOO_INTEGRATION.md) for the Odoo ERP integration design.

## Repository layout

```
rv-brewing-sfa/
├── backend/                     # Node.js + Express + PostgreSQL API
│   ├── src/
│   │   ├── config/              # environment validation & configuration
│   │   ├── integrations/odoo/   # Odoo JSON-RPC client & ERP adapter contract
│   │   ├── middleware/          # JWT auth, RBAC, and global error handling
│   │   └── routes/              # REST API routes
│   └── prisma/                  # Prisma schema, migrations, and seed script
├── mobile-app/                  # Flutter offline-first Android app (sales reps)
├── web-dashboard/               # React + Vite dashboard (managers & C-suite)
├── infra/
│   ├── docker/                  # docker-compose.yml & container env template
│   └── nginx/                   # reverse proxy config
├── scripts/                     # one-off migration / import scripts (incl. legacy Excel importer)
├── docs/                        # architecture, setup, data dictionary, Odoo guide
└── .github/workflows/           # CI (lint, test, build)
```

## Status

Project scaffolding stage — see `docs/PROJECT_PLAN.md` §0 for current phase and next
actions.
