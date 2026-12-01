# Creating and Configuring the GitHub Repository

Since this is business/financial data for RV Brewing, the repository should be
**private**, with access limited to the development team.

## 1. Create the repository

Using the GitHub web UI:
1. Go to https://github.com/new
2. Owner: your account or (recommended) a GitHub Organization for RV Brewing /
   Funworks Media, so access isn't tied to one personal account.
3. Repository name: `rv-brewing-sfa`
4. Visibility: **Private**
5. Do NOT initialize with a README/gitignore/license (we already have these) — or if
   you do, you'll merge them in with the first push below.

Or via the GitHub CLI (`gh`), if installed:

```bash
gh repo create <your-org>/rv-brewing-sfa --private --description "RV Brewing Sales Force Automation platform"
```

## 2. Push the scaffolded project

From the project folder delivered alongside this plan:

```bash
cd rv-brewing-sfa
git init
git add .
git commit -m "Initial project scaffold: backend, mobile-app, web-dashboard, docs, infra"
git branch -M main
git remote add origin https://github.com/<your-org>/rv-brewing-sfa.git
git push -u origin main
```

## 3. Recommended repository settings

- **Branch protection on `main`**: require pull requests before merging, require the
  CI workflow to pass. (Settings → Branches → Add rule)
- **Secrets** (Settings → Secrets and variables → Actions) — needed once deployment
  automation is set up:
  - `VPS_HOST`, `VPS_SSH_KEY`, `VPS_USER` — for auto-deploy on merge to `main`
  - `DATABASE_URL` (staging, if you run one)
- **Collaborators**: add your consultancy team members with appropriate role
  (Write for developers, Admin only for yourself/lead).
- **.gitignore**: already included in the scaffold — covers `node_modules`,
  `.env`, Flutter build artifacts, and Python virtualenvs, so secrets and generated
  files never get committed.

## 4. Suggested branching model

Given a small team, keep this simple:
- `main` — always deployable.
- `dev` — integration branch, merge feature branches here first.
- `feature/<short-name>` — one branch per task from the project plan (e.g.
  `feature/visit-capture-api`, `feature/rep-dashboard-mtd-view`).

Open a PR from `feature/*` → `dev`, and periodically merge `dev` → `main` once tested.
At this team size, a stricter GitFlow model is unnecessary overhead.

## 5. Issue tracking

Use GitHub Issues + a Project board (Projects tab → new board, "Board" view) with
columns `Backlog / In Progress / Review / Done`. Create one issue per numbered task in
`docs/PROJECT_PLAN.md` §3 — this gives you a ready-made backlog to import on day one.
