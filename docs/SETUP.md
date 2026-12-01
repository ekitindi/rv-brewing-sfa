# Local Development Setup

This guide gets the full stack running on a development machine (Linux, matching your
existing Google IDX / Linux workflow). Production deployment documentation
(`docs/DEPLOYMENT.md`) is TBD.

## 1. Prerequisites

Install these once:

```bash
# Node.js (v20 LTS) — via nvm, recommended
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
nvm install 20
nvm use 20

# Docker + Docker Compose
sudo apt update
sudo apt install -y docker.io docker-compose-plugin
sudo usermod -aG docker $USER   # log out/in after this

# Flutter SDK (for the mobile app)
sudo snap install flutter --classic
flutter doctor   # follow any prompts (Android SDK, licenses, etc.)

# Python 3.11+ (for the reporting microservice and legacy import script)
sudo apt install -y python3 python3-pip python3-venv
```

Verify:

```bash
node --version      # should print v20.x
docker --version
flutter --version
python3 --version
```

## 2. Clone the repository

```bash
git clone https://github.com/<your-org>/rv-brewing-sfa.git
cd rv-brewing-sfa
```

(See `docs/GITHUB_SETUP.md` for creating this repository the first time.)

## 3. Start the database

The Postgres + PostGIS database runs in Docker for local dev, so you don't install
Postgres directly on your machine:

```bash
cd infra/docker
docker compose up -d db
```

This starts a Postgres 16 + PostGIS container on `localhost:5432` with credentials from
`infra/docker/.env` (copy `.env.example` to `.env` first and fill in a local password).

## 4. Backend API

```bash
cd backend
cp .env.example .env          # set DATABASE_URL to match the docker-compose db
npm install
npx prisma migrate dev        # creates all tables from the schema
npx prisma db seed            # optional (or: npm run prisma:seed) — loads sample regions/territories/SKUs
npm run dev                   # starts the API on http://localhost:4000
```

Confirm it's running:

```bash
curl http://localhost:4000/health
# {"status":"ok"}
```

API docs (Swagger UI) will be at `http://localhost:4000/docs` once Phase 1 item 7 is
implemented.

## 5. Import historical data (optional but recommended)

To load your existing `master_sales_data.xlsx` history into the new database:

```bash
cd scripts
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3 import_legacy_excel.py --file /path/to/master_sales_data.xlsx --token <admin_jwt>
```

This populates Targets, SKU volumes, and Collections history so dashboards show trends
from day one instead of starting blank.

## 6. Web dashboard

```bash
cd web-dashboard
npm install
cp .env.example .env          # set VITE_API_URL=http://localhost:4000
npm run dev                   # starts on http://localhost:5173
```

Open `http://localhost:5173` — log in with a seeded admin account (see
`backend/prisma/seed.ts` for default credentials in dev mode; **change these before
any real deployment**).

## 7. Mobile app (Flutter)

```bash
cd mobile-app
flutter pub get
```

Point the app at your local backend for testing — edit `lib/config/env.dart`:

```dart
const String apiBaseUrl = "http://10.0.2.2:4000"; // 10.0.2.2 = host machine, from Android emulator
```

Run on an emulator or connected Android device:

```bash
flutter devices          # confirm a device/emulator is available
flutter run
```

To test offline behaviour: turn on airplane mode on the emulator/device mid-session,
capture a visit, then reconnect and confirm it syncs (watch the backend logs or the
`SyncLog` table).

## 8. Running everything together (docker compose)

Once you're past initial dev and want to test the full stack together:

```bash
cd infra/docker
docker compose up -d --build
```

This brings up: Postgres, backend API, web-dashboard (built static files served via
Nginx), and Nginx as the entry point on `http://localhost:8080`.

## 9. Common issues

| Problem | Fix |
|---|---|
| `flutter doctor` flags missing Android licenses | `flutter doctor --android-licenses`, accept all |
| Backend can't reach Postgres | Confirm `docker compose ps` shows `db` as healthy; check `DATABASE_URL` in `backend/.env` matches the compose service name/port |
| Emulator can't reach local API | Use `10.0.2.2` not `localhost` from the Android emulator; a physical device needs your machine's LAN IP instead |
| Prisma migration fails | Delete the dev database volume (`docker compose down -v`) and re-run `docker compose up -d db` + `npx prisma migrate dev` — safe in local dev only, never in production |
