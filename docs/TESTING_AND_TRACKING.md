# Tracking Progress & Testing Guide

This guide explains how to track project progress across phases and how to test backend
and frontend changes locally (including interactively in Vivaldi).

---

## 1. Tracking Development Progress

1. **Git Branches & Pull Requests (`feature/*` → `dev` → `main`):**
   - Each milestone is developed on a `feature/<short-name>` branch created from `dev`.
   - Open a Pull Request on GitHub from `feature/*` → `dev` to review diffs and confirm CI
     passes before merging.
   - Periodically merge `dev` → `main` once tested.
2. **GitHub Actions CI:**
   - Every push and PR to `main` or `dev` runs `.github/workflows/ci.yml` (`backend`:
     `prisma generate`, `prisma migrate deploy` against PostGIS 16, `eslint`, `tsc`,
     `jest`; `web-dashboard`: `tsc && vite build`).
   - Check the **Actions** tab on GitHub to verify green builds.
3. **Project Checklist & Issues:**
   - `docs/PROJECT_PLAN.md` §3 tracks `[x]` / `[~]` / `[ ]` status per phase item.
   - You can mirror each numbered item in `docs/PROJECT_PLAN.md` as a GitHub Issue on
     a GitHub Project board (`Backlog / In Progress / Review / Done`).

---

## 2. Running Automated Checks Locally (No Database Needed)

Run these at any time to verify types, linting, builds, and unit/API tests:

```bash
# Backend: Prisma validation, ESLint, TypeScript build, and Jest tests
cd backend
DATABASE_URL="postgresql://sfa_user:changeme@localhost:5432/rv_brewing_sfa?schema=public" npx prisma validate
npx prisma generate
npm run lint
npm run build
npm test

# Web Dashboard: TypeScript + Vite production build
cd ../web-dashboard
npm run build

# Python legacy importer syntax check
cd ..
python3 -m py_compile scripts/import_legacy_excel.py
```

---

## 3. Running & Testing Against a Live PostgreSQL Database

1. **Start Docker & PostgreSQL + PostGIS:**
   ```bash
   cd infra/docker
   cp -n .env.example .env
   docker compose up -d db
   ```
   *(If Docker isn't running yet on Linux: `sudo systemctl start docker`.)*

2. **Apply migrations, seed dev data, and start the backend API:**
   ```bash
   cd ../../backend
   cp -n .env.example .env
   npx prisma migrate deploy
   npx prisma db seed
   npm run dev
   ```
   - Seeded dev admin login: phone `0700000000`, password `changeme123` (**dev only**).

3. **Interactive API Testing in Vivaldi (Swagger UI):**
   - Open `http://localhost:4000/docs` in Vivaldi.
   - Raw OpenAPI 3.0.3 JSON is also served at `http://localhost:4000/docs.json`.
   - Workflow in Swagger UI:
     1. Run `POST /auth/login` with `{"phone": "0700000000", "password": "changeme123"}`.
     2. Copy the returned `token`, click **Authorize** at the top right of Swagger UI,
        paste the token, and click **Authorize**.
     3. Try any endpoint (`GET /auth/me`, `GET /regions`, `GET /skus`, `POST /users`,
        `POST /outlets`, `GET /outlets/nearby`, `POST /visits`, `POST /collections`,
        `POST /targets`, `GET /reports/summary`, `GET /reports/churn`).
     4. Test token rotation with `POST /auth/refresh` using the `refreshToken` from login.

4. **Test the Web Dashboard in Vivaldi:**
   ```bash
   cd web-dashboard
   cp -n .env.example .env
   npm run dev
   ```
   - Open `http://localhost:5173` in Vivaldi, sign in with `0700000000` / `changeme123`,
     and verify live target/achievement rows load from `/reports/achievement`.

5. **Test the Legacy Excel Importer (optional):**
   ```bash
   cd scripts
   python3 -m venv venv && source venv/bin/activate
   pip install -r requirements.txt
   python3 import_legacy_excel.py --file /path/to/master_sales_data.xlsx --token <admin_jwt>
   ```
