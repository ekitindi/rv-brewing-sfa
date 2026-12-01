# Odoo ERP Integration Guide

This document describes how the RV Brewing SFA platform is structured to integrate
with **Odoo ERP** asynchronously without disrupting offline-first mobile capture.

## 1. Architecture: Asynchronous Transactional Outbox

Field reps operate in low-connectivity territories, and Odoo availability or
maintenance windows must never block mobile sync (`POST /visits`, `POST /collections`,
`POST /outlets`).

All ERP synchronization therefore uses a **decoupled outbox pattern**:

1. **SFA writes locally to PostgreSQL first.** Mobile sync requests commit to
   PostgreSQL immediately and enqueue an `ErpSyncJob` row in the same database
   transaction when outbound ERP sync is enabled.
2. **Background sync worker (`ErpSyncJob`).** A scheduled/background worker reads
   `ErpSyncJob` rows with `status = pending`, calls Odoo via
   `backend/src/integrations/odoo/client.ts` (`OdooJsonRpcClient`), and updates
   both the job row (`status`, `attempts`, `lastError`, `processedAt`) and the
   domain record (`externalId`, `erpSyncStatus`, `erpSyncedAt`).
3. **Graceful degradation.** Odoo integration is controlled by `ODOO_ENABLED`
   (default `false`). When disabled, the SFA platform operates completely standalone.

## 2. Source of Truth & Entity Mapping

| SFA Entity | Odoo Model | Direction | Natural / External Key Mapping |
|---|---|---|---|
| `SKU` | `product.product` | Odoo → SFA | `SKU.externalId` ← Odoo `id`; `SKU.code` ← `default_code`; `SKU.unitPrice` ← `list_price`; `SKU.uom` ← `uom_id`; `SKU.active` ← `active` |
| `Outlet` | `res.partner` | Bidirectional | `Outlet.externalId` ↔ Odoo `id`; `Outlet.parentOutletId` ↔ `parent_id` (distributor hierarchy); `Outlet.creditLimit` ← `credit_limit` |
| `User` | `res.users` | Odoo → SFA (mapping) | `User.externalId` ← Odoo `id` (salesperson attribution on orders) |
| `Region` / `Territory` | `crm.team` | Odoo → SFA (optional) | `Region.externalId` / `Territory.externalId` ← Odoo `id` |
| `DeliverySKU` | `sale.order` / `sale.order.line` | SFA → Odoo | Grouped by `DeliverySKU.orderReference`; `externalId` ← Odoo order/line `id` |
| `Collection` | `account.payment` | SFA → Odoo | `Collection.externalId` ← Odoo payment `id`; maps `paymentMethod`, `amount`, `currency`, `referenceNumber` |

> **Note:** `Visit`, `CompetitorObservation`, and `ShareOfShelf` remain SFA-only
> field-intelligence records and are not pushed to Odoo unless custom Odoo CRM
> fields are explicitly requested later.

## 3. Idempotency & Duplicate Prevention

Financial records (`sale.order`, `account.payment`) must never be duplicated on
network retries:

- Every `ErpSyncJob` has a unique `idempotencyKey` (for example
  `sale.order:<orderReference>` or `account.payment:<collectionId>`).
- Every synced entity persists its Odoo record ID in `externalId` (`@unique`).
- Before creating a record in Odoo, the worker checks `externalId` (and, for
  sales orders, `client_order_ref` in Odoo) so retried jobs update or skip rather
  than creating duplicates.

## 4. Security & Credentials

- Configure a dedicated, least-privilege Odoo integration user (not a human
  administrator account).
- Authenticate over **HTTPS** using an Odoo **API Key** (`ODOO_API_KEY`) via
  `/jsonrpc` (`common.authenticate` + `object.execute_kw`).
- Keep `ODOO_URL`, `ODOO_DB`, `ODOO_USERNAME`, and `ODOO_API_KEY` solely in
  server-side `.env` / secrets management — never expose them to the mobile app
  or web dashboard.

## 5. Phased Rollout

1. **Phase A — Master Data Inbound (Read-only from Odoo):**
   Pull `product.product` into `SKU` (`code`, `unitPrice`, `uom`, `active`) and
   existing distributors/customers (`res.partner`) into `Outlet` (`externalId`,
   `parentOutletId`, `creditLimit`).
2. **Phase B — Draft Orders & Payments Outbound:**
   Enqueue `ErpSyncJob` entries on `Outlet`, `DeliverySKU`, and `Collection`
   writes; push them to Odoo as **draft** `sale.order` and `account.payment`
   records for finance review before posting.
3. **Phase C — Automated Reconciliation & Status Pull:**
   Sync invoice/credit status and payment reconciliation back from Odoo into SFA
   dashboards.
