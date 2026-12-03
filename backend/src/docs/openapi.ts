import { env } from "../config/env";

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "RV Brewing SFA API",
    version: "0.1.0",
    description:
      "REST API for the RV Brewing Sales Force Automation (SFA) platform — field capture, reporting, legacy import, and Odoo ERP readiness.",
  },
  servers: [
    { url: `http://localhost:${env.PORT}`, description: "Local development" },
    { url: "/api", description: "Nginx reverse proxy" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/health": {
      get: {
        tags: ["System"],
        summary: "Health check",
        security: [],
        responses: { "200": { description: "Service healthy" } },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in with phone and password",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["phone", "password"],
                properties: {
                  phone: { type: "string", example: "0700000000" },
                  password: { type: "string", example: "changeme123" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Returns access JWT, refreshToken, and user" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/auth/refresh": {
      post: {
        tags: ["Auth"],
        summary: "Rotate refresh token and issue a new access JWT",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["refreshToken"],
                properties: { refreshToken: { type: "string" } },
              },
            },
          },
        },
        responses: {
          "200": { description: "New access JWT and rotated refreshToken" },
          "401": { description: "Invalid, expired, or revoked refresh token" },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Revoke a refresh token",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["refreshToken"],
                properties: { refreshToken: { type: "string" } },
              },
            },
          },
        },
        responses: { "204": { description: "Logged out" } },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get the currently authenticated user profile",
        responses: { "200": { description: "User profile" } },
      },
      patch: {
        tags: ["Auth"],
        summary: "Update own contact details or password",
        responses: { "200": { description: "Updated user profile" } },
      },
    },
    "/users": {
      get: {
        tags: ["Users"],
        summary: "List users (managers/admins; regional managers scoped to region)",
        parameters: [
          { name: "role", in: "query", schema: { type: "string" } },
          { name: "active", in: "query", schema: { type: "boolean" } },
        ],
        responses: { "200": { description: "Array of users" } },
      },
      post: {
        tags: ["Users"],
        summary: "Create a user (admin / national_manager)",
        responses: { "201": { description: "Created user" } },
      },
    },
    "/users/{id}": {
      patch: {
        tags: ["Users"],
        summary: "Update a user or assignment (admin / national_manager / regional_manager for own-region reps)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Updated user" } },
      },
      delete: {
        tags: ["Users"],
        summary: "Soft-disable a user (admin / national_manager)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "User deactivated" } },
      },
    },
    "/regions": {
      get: {
        tags: ["Regions"],
        summary: "List all regions with territories and assigned users",
        responses: { "200": { description: "Array of regions" } },
      },
      post: {
        tags: ["Regions"],
        summary: "Create a region (admin / national_manager)",
        responses: { "201": { description: "Created region" } },
      },
    },
    "/regions/{id}": {
      patch: {
        tags: ["Regions"],
        summary: "Update a region name (admin / national_manager)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Updated region" } },
      },
      delete: {
        tags: ["Regions"],
        summary: "Remove an empty region (admin / national_manager)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "204": { description: "Region removed" }, "409": { description: "Region has linked records" } },
      },
    },
    "/regions/territories/{id}": {
      patch: {
        tags: ["Regions"],
        summary: "Update or reassign a territory (admin / national_manager)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Updated territory" } },
      },
      delete: {
        tags: ["Regions"],
        summary: "Remove an unused territory (admin / national_manager)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "204": { description: "Territory removed" }, "409": { description: "Territory has linked records" } },
      },
    },
    "/regions/{regionId}/territories": {
      post: {
        tags: ["Regions"],
        summary: "Create a territory within a region (admin / national_manager)",
        parameters: [{ name: "regionId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "201": { description: "Created territory" } },
      },
    },
    "/skus": {
      get: {
        tags: ["SKUs"],
        summary: "List active SKUs",
        parameters: [{ name: "includeInactive", in: "query", schema: { type: "boolean" } }],
        responses: { "200": { description: "Array of SKUs" } },
      },
      post: {
        tags: ["SKUs"],
        summary: "Create a SKU (admin / national_manager)",
        responses: { "201": { description: "Created SKU" } },
      },
    },
    "/skus/{id}": {
      patch: {
        tags: ["SKUs"],
        summary: "Update a SKU (admin / national_manager)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Updated SKU" } },
      },
    },
    "/outlets": {
      get: {
        tags: ["Outlets"],
        summary: "List role-scoped outlets with optional filters",
        parameters: [
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "outletType", in: "query", schema: { type: "string" } },
          { name: "territoryId", in: "query", schema: { type: "string" } },
          { name: "search", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Array of outlets" } },
      },
      post: {
        tags: ["Outlets"],
        summary: "Create an outlet",
        responses: { "201": { description: "Created outlet" } },
      },
    },
    "/outlets/nearby": {
      get: {
        tags: ["Outlets"],
        summary: "Find active outlets within radiusKm of (lat, lng)",
        parameters: [
          { name: "lat", in: "query", required: true, schema: { type: "number" } },
          { name: "lng", in: "query", required: true, schema: { type: "number" } },
          { name: "radiusKm", in: "query", schema: { type: "number", default: 5 } },
        ],
        responses: { "200": { description: "Outlets sorted by distanceKm" } },
      },
    },
    "/outlets/{id}": {
      get: {
        tags: ["Outlets"],
        summary: "Get an outlet by ID (RBAC-checked)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Outlet details" } },
      },
      patch: {
        tags: ["Outlets"],
        summary: "Update an outlet (RBAC-checked)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Updated outlet" } },
      },
    },
    "/visits": {
      get: {
        tags: ["Visits"],
        summary: "List visits with role scoping and filters",
        parameters: [
          { name: "repId", in: "query", schema: { type: "string" } },
          { name: "outletId", in: "query", schema: { type: "string" } },
          { name: "from", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "to", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "limit", in: "query", schema: { type: "integer", default: 100 } },
        ],
        responses: { "200": { description: "Array of visits" } },
      },
      post: {
        tags: ["Visits"],
        summary: "Create a visit with nested competitor obs, share-of-shelf, and deliveries",
        responses: { "201": { description: "Created visit" } },
      },
    },
    "/visits/{id}": {
      get: {
        tags: ["Visits"],
        summary: "Get visit details by ID (RBAC-checked)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Visit details" } },
      },
    },
    "/collections": {
      get: {
        tags: ["Collections"],
        summary: "List payment collections with role scoping and filters",
        responses: { "200": { description: "Array of collections" } },
      },
      post: {
        tags: ["Collections"],
        summary: "Record a payment collection",
        responses: { "201": { description: "Created collection" } },
      },
    },
    "/collections/summary": {
      get: {
        tags: ["Collections"],
        summary: "Aggregate collections, breakdown by method, and action tier",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "from", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "to", in: "query", schema: { type: "string", format: "date-time" } },
        ],
        responses: { "200": { description: "Collection summary" } },
      },
    },
    "/targets": {
      get: {
        tags: ["Targets"],
        summary: "List role-scoped monthly targets",
        responses: { "200": { description: "Array of targets" } },
      },
      post: {
        tags: ["Targets"],
        summary: "Create or upsert a monthly target (managers/admins)",
        responses: { "201": { description: "Created/upserted target" } },
      },
    },
    "/targets/{id}": {
      patch: {
        tags: ["Targets"],
        summary: "Update a target (managers/admins)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Updated target" } },
      },
      delete: {
        tags: ["Targets"],
        summary: "Delete a target (admin / national_manager)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { "204": { description: "Deleted" } },
      },
    },
    "/reports/achievement": {
      get: {
        tags: ["Reports"],
        summary: "Live MTD achievement per rep for a month",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Achievement rows" } },
      },
    },
    "/reports/summary": {
      get: {
        tags: ["Reports"],
        summary: "Live MTD, QTD, YTD and QTD baseline summary",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Period rollup summary" } },
      },
    },
    "/reports/churn": {
      get: {
        tags: ["Reports"],
        summary: "Rolling 3-month distributor/outlet activity, status, and MTD sales/collection metrics",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "activeThreshold", in: "query", schema: { type: "integer", default: 2 } },
          { name: "regionId", in: "query", schema: { type: "string" } },
          { name: "region", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Outlet activity rollup with MTD target, actual, achievement, billing, collections, and collection rate" } },
      },
    },
    "/reports/sku-sellthrough": {
      get: {
        tags: ["Reports"],
        summary: "SKU-level sell-through boxes and revenue for a period",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "regionId", in: "query", schema: { type: "string" } },
          { name: "region", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "SKU sell-through rows" } },
      },
    },
    "/reports/volume-trends": {
      get: {
        tags: ["Reports"],
        summary: "Month-on-month sales volume and collection rate trends (role, region, or rep scoped)",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "regionId", in: "query", schema: { type: "string" } },
          { name: "region", in: "query", schema: { type: "string" } },
          { name: "repId", in: "query", schema: { type: "string" } },
          { name: "months", in: "query", schema: { type: "integer", default: 12 } },
        ],
        responses: { "200": { description: "Monthly sales volume (points) and collection rate (collectionPoints) trend points" } },
      },
    },
    "/reports/competitor-intel": {
      get: {
        tags: ["Reports"],
        summary: "Share-of-shelf and competitor observations rollup for a period",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Competitor intelligence rollup" } },
      },
    },
    "/reports/coverage": {
      get: {
        tags: ["Reports"],
        summary: "Outlet visit coverage and overdue-visit compliance",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Outlet coverage rows and summary" } },
      },
    },
    "/reports/periods": {
      get: {
        tags: ["Reports"],
        summary: "List distinct (year, month) periods available in Targets",
        responses: { "200": { description: "Available periods and latest period" } },
      },
    },
    "/reports/regional-comparison": {
      get: {
        tags: ["Reports"],
        summary: "Aggregated performance across all regions (visible to all roles)",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Regional comparison rollup" } },
      },
    },
    "/reports/rep-leaderboard": {
      get: {
        tags: ["Reports"],
        summary: "Company-wide sales rep peer leaderboard (visible to all roles)",
        parameters: [
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Ranked rep leaderboard" } },
      },
    },
    "/reports/rep-detail/{repId}": {
      get: {
        tags: ["Reports"],
        summary: "Detailed rep territory view (RBAC-scoped)",
        parameters: [
          { name: "repId", in: "path", required: true, schema: { type: "string" } },
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
        ],
        responses: { "200": { description: "Rep KPIs, SKUs, distributors, weekly sales" } },
      },
    },
    "/reports/distributor-detail/{distributorId}": {
      get: {
        tags: ["Reports"],
        summary: "Detailed distributor performance, MoM volume trend & collection rate trend (RBAC-scoped)",
        parameters: [
          { name: "distributorId", in: "path", required: true, schema: { type: "string" } },
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "months", in: "query", schema: { type: "integer", default: 12 } },
        ],
        responses: { "200": { description: "Distributor KPIs, volume trend, collection rate trend, rep history" } },
      },
    },
    "/reports/appraisals": {
      get: {
        tags: ["Reports"],
        summary: "Role-scoped quarterly and yearly performance appraisals",
        parameters: [
          {
            name: "periodType",
            in: "query",
            schema: { type: "string", enum: ["quarterly", "yearly"], default: "quarterly" },
          },
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "quarter", in: "query", schema: { type: "integer", minimum: 1, maximum: 4 } },
        ],
        responses: { "200": { description: "Quarterly or yearly appraisals and history" } },
      },
    },
    "/reports/export/{format}": {
      get: {
        tags: ["Reports"],
        summary: "Generate and download Sales_Report XLSX or Sales_Presentation PPTX",
        parameters: [
          { name: "format", in: "path", required: true, schema: { type: "string", enum: ["xlsx", "pptx"] } },
          { name: "year", in: "query", schema: { type: "integer" } },
          { name: "month", in: "query", schema: { type: "integer" } },
          { name: "regenerate", in: "query", schema: { type: "boolean" } },
        ],
        responses: { "200": { description: "Binary XLSX or PPTX download" } },
      },
    },
    "/import/live-status": {
      get: {
        tags: ["Import"],
        summary: "Get live Master Excel auto-sync watcher status (all authenticated roles)",
        responses: { "200": { description: "Live sync status and version" } },
      },
    },
    "/import/events": {
      get: {
        tags: ["Import"],
        summary: "SSE stream pushing real-time Master Excel sync status & version updates",
        responses: { "200": { description: "text/event-stream of status events" } },
      },
    },
    "/import/sync-status": {
      get: {
        tags: ["Import"],
        summary: "Check master_sales_data.xlsx file status and PostgreSQL row counts",
        responses: { "200": { description: "Sync status and counts" } },
      },
    },
    "/import/sync-master-excel": {
      post: {
        tags: ["Import"],
        summary: "Sync master_sales_data.xlsx from configured local path into PostgreSQL",
        responses: { "200": { description: "Sync counts" } },
      },
    },
    "/import/legacy-data": {
      post: {
        tags: ["Import"],
        summary: "Import historical master_sales_data.xlsx sheets (with optional reconcile pruning)",
        responses: { "201": { description: "Import summary counts" } },
      },
    },
    "/sync/bootstrap": {
      get: {
        tags: ["Mobile Sync"],
        summary: "Download offline bundle (profile, regions, outlets, SKUs, rep KPIs, recent visits/collections)",
        responses: { "200": { description: "Mobile offline bootstrap payload" } },
      },
    },
    "/sync/logs": {
      get: {
        tags: ["Mobile Sync"],
        summary: "List role-scoped mobile device sync logs (with status filter for conflicts/failures)",
        parameters: [
          { name: "status", in: "query", schema: { type: "string", enum: ["pending", "synced", "conflict", "failed"] } },
          { name: "limit", in: "query", schema: { type: "integer", default: 50 } },
        ],
        responses: { "200": { description: "Array of SyncLog rows" } },
      },
      post: {
        tags: ["Mobile Sync"],
        summary: "Record a mobile device sync log entry",
        responses: { "201": { description: "Created SyncLog row" } },
      },
    },
  },
} as const;
