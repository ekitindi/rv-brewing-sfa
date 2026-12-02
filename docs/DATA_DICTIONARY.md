# Data Dictionary

Full field-level reference for the core entities. Legacy column mappings are noted
where a field replaces or extends something from `master_sales_data.xlsx`, and Odoo
ERP mapping fields are noted where applicable (see `docs/ODOO_INTEGRATION.md`).

## User
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| name | string | |
| phone | string | unique, used for login on mobile |
| email | string | unique, nullable (reps may not have one) |
| password_hash | string | bcrypt |
| role | enum | `rep`, `regional_manager`, `national_manager`, `csuite`, `admin` |
| external_id | string | unique, nullable — Odoo `res.users` ID |
| region_id | uuid FK | nullable for csuite/admin |
| territory_id | uuid FK | nullable |
| active | boolean | soft-disable instead of delete |
| created_at / updated_at | timestamp | |

## Region
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| name | string | e.g. "Central", "Western Kenya", "Eastern Kenya" — matches legacy `region_map` |
| external_id | string | unique, nullable — Odoo `crm.team` ID |
| created_at / updated_at | timestamp | |

## Territory
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| name | string | e.g. "Nairobi", "Kisii" |
| external_id | string | unique, nullable |
| region_id | uuid FK | |
| created_at / updated_at | timestamp | |

## Outlet
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| name | string | |
| owner_contact_name | string | |
| phone | string | |
| outlet_type | enum | `bar`, `retail`, `wholesale`, `restaurant`, `distributor`, `other` |
| latitude / longitude | decimal | captured on first visit via device GPS |
| territory_id | uuid FK | |
| assigned_rep_id | uuid FK → User | |
| parent_outlet_id | uuid FK → Outlet | nullable — links retail outlets to parent distributor (Odoo `res.partner.parent_id`) |
| credit_limit | decimal | nullable — synced from Odoo `res.partner` |
| external_id | string | unique, nullable — Odoo `res.partner` ID |
| erp_sync_status | enum | `not_synced`, `pending`, `synced`, `failed`, `conflict` |
| erp_synced_at | timestamp | nullable |
| date_onboarded | date | |
| status | enum | `active`, `dormant`, `closed` |
| created_at / updated_at | timestamp | |

## Visit
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| outlet_id | uuid FK | |
| rep_id | uuid FK → User | |
| visit_datetime | timestamp | |
| gps_lat / gps_lng | decimal | captured at check-in, for visit verification |
| general_comments | text | |
| external_id | string | unique, nullable |
| created_at / updated_at | timestamp | |

## CompetitorObservation
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| visit_id | uuid FK | |
| competitor_brand | string | |
| competitor_sku | string | nullable |
| shelf_facings | int | |
| price_observed | decimal | nullable |
| promo_notes | text | nullable |

## ShareOfShelf
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| visit_id | uuid FK | |
| our_facings | int | |
| total_facings | int | percentage computed in app/API: our_facings / total_facings |

## SKU
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| name | string | unique, e.g. "SUPA #2", "SPACE #2" — matches legacy `SKU_Data` sheet values |
| code | string | unique, nullable — internal/Odoo `default_code` (e.g. `SUPA-02`) |
| category | string | nullable |
| uom | string | default `"box"` — maps to Odoo `uom.uom` |
| unit_price | decimal | |
| active | boolean | default `true` — soft-archive products synced from Odoo |
| external_id | string | unique, nullable — Odoo `product.product` ID |
| erp_synced_at | timestamp | nullable |
| created_at / updated_at | timestamp | |

## DeliverySKU
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| visit_id | uuid FK | nullable — a delivery can be logged standalone |
| outlet_id | uuid FK | nullable — required for standalone deliveries / Odoo `sale.order` |
| rep_id | uuid FK → User | nullable — salesperson attribution |
| sku_id | uuid FK | |
| boxes_delivered | decimal | |
| unit_value | decimal | snapshot of `SKU.unit_price` at time of sale |
| line_total | decimal | computed server-side (`boxes_delivered * unit_value`) |
| delivery_datetime | timestamp | |
| order_reference | string | nullable — groups lines into one Odoo `sale.order` |
| external_id | string | unique, nullable — Odoo `sale.order.line` / order ID |
| erp_sync_status | enum | `not_synced`, `pending`, `synced`, `failed`, `conflict` |
| erp_synced_at | timestamp | nullable |
| created_at / updated_at | timestamp | |

## Collection
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| outlet_id | uuid FK | nullable |
| distributor_id | uuid FK → Outlet | nullable — matches legacy `Distributor_Collections` sheet |
| rep_id | uuid FK | |
| amount | decimal | |
| currency | string | default `"KES"` |
| payment_method | enum | `cash`, `mpesa`, `cheque`, `bank_transfer` |
| collection_datetime | timestamp | |
| reference_number | string | nullable |
| notes | text | nullable |
| external_id | string | unique, nullable — Odoo `account.payment` ID |
| erp_sync_status | enum | `not_synced`, `pending`, `synced`, `failed`, `conflict` |
| erp_synced_at | timestamp | nullable |
| created_at / updated_at | timestamp | |

## Target
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| rep_id | uuid FK | nullable if it's a territory/region-level target |
| region_id / territory_id | uuid FK | |
| year | int | |
| month | int | 1–12, matches legacy convention exactly |
| sales_target / sales_actual | decimal | mirrors `Rep_Data` sheet |
| collection_target / collection_actual | decimal | mirrors `Dealer_Data` sheet |
| created_at / updated_at | timestamp | |

## SyncLog (mobile offline sync)
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| device_id | string | |
| user_id | uuid FK | |
| entity_type | string | e.g. "Visit", "Collection" |
| entity_id | uuid | |
| synced_at | timestamp | |
| status | enum | `pending`, `synced`, `conflict`, `failed` |

## ErpSyncJob (Odoo ERP outbox)
| Field | Type | Notes |
|---|---|---|
| id | uuid | PK |
| direction | enum | `outbound`, `inbound` |
| entity_type | string | e.g. `"Outlet"`, `"DeliverySKU"`, `"Collection"`, `"SKU"` |
| entity_id | uuid | local record ID |
| odoo_model | string | e.g. `"res.partner"`, `"sale.order"`, `"account.payment"`, `"product.product"` |
| operation | string | e.g. `"upsert"`, `"create"`, `"pull"` |
| idempotency_key | string | unique — prevents duplicate financial records on retry |
| payload | json | nullable — snapshot of data to sync |
| status | enum | `not_synced`, `pending`, `synced`, `failed`, `conflict` |
| attempts | int | retry counter |
| last_error | text | nullable |
| external_id | string | nullable — resulting Odoo ID |
| created_at / updated_at | timestamp | |
| processed_at | timestamp | nullable |

---

## Monthly Excel Analytics Tables (`master_sales_data.xlsx` Sync)

Synced idempotently from `master_sales_data.xlsx` via `scripts/sync_master_excel.py`
and `POST /import/sync-master-excel`:

- **SkuMonthlyVolume** — `(rep_id, sku_id, year, month)` unique, `volume` in **Cases**.
- **DealerMonthlyPerformance** — `(distributor_id, year, month)` unique, `target` / `actual` in **Cases**.
- **DistributorCollectionMonthly** — `(distributor_id, year, month)` unique, `sales_billed` / `collections_received` in **KES**.
- **WeeklySales** — `(rep_id, year, month, week)` unique, `sales` in **Cases**.

> **Units convention:** Sales targets, actuals, SKU volumes, dealer volumes, and weekly
> sales are tracked in **Cases/Boxes**; distributor billing and collections are tracked
> in **KES**.

---

## Legacy quarter logic (preserved from `monthly_report_proper.py`)

The existing script's quarter definitions and baseline logic carry over unchanged into
the new reporting service, so historical figures remain comparable:

- Q1 = Jan–Mar, Q2 = Apr–Jun, Q3 = Jul–Sep, Q4 = Oct–Dec.
- Baseline for QTD growth = last month of the prior quarter (or December of the prior
  year, for Q1).
- Distributor "active" threshold = minimum purchases in a rolling 3-month window
  (currently 2 — configurable, matches `CONFIG["active_threshold"]`).
- Collection-rate action thresholds (used in both the legacy PPTX "Collections Action
  Plan" slide and the new dashboard alerts): below 50% → immediate/COD only, below 70%
  → urgent/tighten credit, below 85% → monitor, 85%+ → maintain.
