import dotenv from "dotenv";

dotenv.config();

const NODE_ENV = process.env.NODE_ENV || "development";
const rawJwtSecret = process.env.JWT_SECRET;

if (
  NODE_ENV === "production" &&
  (!rawJwtSecret || rawJwtSecret === "dev-secret-change-me" || rawJwtSecret === "replace-with-a-long-random-string")
) {
  throw new Error("JWT_SECRET must be set to a strong secret in production");
}

export const env = {
  NODE_ENV,
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 4000,
  JWT_SECRET: rawJwtSecret || "dev-secret-change-me",
  odoo: {
    enabled: process.env.ODOO_ENABLED === "true",
    url: process.env.ODOO_URL || "",
    db: process.env.ODOO_DB || "",
    username: process.env.ODOO_USERNAME || "",
    apiKey: process.env.ODOO_API_KEY || "",
  },
} as const;
