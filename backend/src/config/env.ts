import dotenv from "dotenv";

dotenv.config();

const NODE_ENV = process.env.NODE_ENV || "development";
const rawJwtSecret = process.env.JWT_SECRET;
const rawRefreshSecret = process.env.JWT_REFRESH_SECRET;

const INSECURE_DEFAULTS = new Set([
  "dev-secret-change-me",
  "replace-with-a-long-random-string",
]);

if (NODE_ENV === "production" && (!rawJwtSecret || INSECURE_DEFAULTS.has(rawJwtSecret))) {
  throw new Error("JWT_SECRET must be set to a strong secret in production");
}

if (NODE_ENV === "production" && (!rawRefreshSecret || INSECURE_DEFAULTS.has(rawRefreshSecret))) {
  throw new Error("JWT_REFRESH_SECRET must be set to a strong secret in production");
}

const jwtSecret = rawJwtSecret || "dev-secret-change-me";
const parsedRefreshDays = process.env.JWT_REFRESH_EXPIRES_DAYS
  ? parseInt(process.env.JWT_REFRESH_EXPIRES_DAYS, 10)
  : 30;

const parsedDebounceMs = process.env.MASTER_EXCEL_WATCH_DEBOUNCE_MS
  ? parseInt(process.env.MASTER_EXCEL_WATCH_DEBOUNCE_MS, 10)
  : 1200;
const parsedPollMs = process.env.MASTER_EXCEL_WATCH_POLL_MS
  ? parseInt(process.env.MASTER_EXCEL_WATCH_POLL_MS, 10)
  : 3000;

export const env = {
  NODE_ENV,
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 4000,
  JWT_SECRET: jwtSecret,
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || "1h",
  JWT_REFRESH_SECRET: rawRefreshSecret || `${jwtSecret}-refresh`,
  JWT_REFRESH_EXPIRES_DAYS: Number.isFinite(parsedRefreshDays) && parsedRefreshDays > 0 ? parsedRefreshDays : 30,
  reports: {
    masterExcelPath: process.env.MASTER_EXCEL_PATH || "",
    reportScriptPath: process.env.REPORT_SCRIPT_PATH || "",
    reportOutputDir: process.env.REPORT_OUTPUT_DIR || "",
    pythonBin: process.env.PYTHON_BIN || "python3",
    watchExcel: process.env.MASTER_EXCEL_WATCH !== "false",
    watchDebounceMs:
      Number.isFinite(parsedDebounceMs) && parsedDebounceMs >= 200 ? parsedDebounceMs : 1200,
    watchPollMs:
      Number.isFinite(parsedPollMs) && parsedPollMs >= 1000 ? parsedPollMs : 3000,
  },
  odoo: {
    enabled: process.env.ODOO_ENABLED === "true",
    url: process.env.ODOO_URL || "",
    db: process.env.ODOO_DB || "",
    username: process.env.ODOO_USERNAME || "",
    apiKey: process.env.ODOO_API_KEY || "",
  },
} as const;
