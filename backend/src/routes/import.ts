import crypto from "crypto";
import { Router } from "express";
import bcrypt from "bcrypt";
import { PaymentMethod } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

export const importRouter = Router();
importRouter.use(requireAuth);

const legacyRowSchema = z.record(z.string(), z.unknown());

const legacyImportSchema = z.object({
  repData: z.array(legacyRowSchema).min(1, "repData must contain at least one row"),
  skuData: z.array(legacyRowSchema).optional().default([]),
  dealerData: z.array(legacyRowSchema).optional().default([]),
  collectionsData: z.array(legacyRowSchema).optional().default([]),
});

function pickField(row: Record<string, unknown>, aliases: string[]): unknown {
  const entries = new Map(
    Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v])
  );
  for (const alias of aliases) {
    const val = entries.get(alias.toLowerCase());
    if (val !== undefined && val !== null && val !== "") {
      return val;
    }
  }
  return undefined;
}

function pickString(row: Record<string, unknown>, aliases: string[]): string | undefined {
  const val = pickField(row, aliases);
  if (val === undefined) return undefined;
  const s = String(val).trim();
  return s.length > 0 && s.toLowerCase() !== "nan" ? s : undefined;
}

function pickNumber(row: Record<string, unknown>, aliases: string[]): number | undefined {
  const val = pickField(row, aliases);
  if (val === undefined) return undefined;
  const n = typeof val === "number" ? val : Number(String(val).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : undefined;
}

function normalizePaymentMethod(raw: string | undefined): PaymentMethod {
  const val = (raw ?? "bank_transfer").toLowerCase().replace(/[\s-]+/g, "_");
  if (val === "cash") return PaymentMethod.cash;
  if (val === "mpesa" || val === "m_pesa") return PaymentMethod.mpesa;
  if (val === "cheque" || val === "check") return PaymentMethod.cheque;
  return PaymentMethod.bank_transfer;
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Imports historical sheets from scripts/import_legacy_excel.py.
importRouter.post(
  "/legacy-data",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const payload = legacyImportSchema.parse(req.body);

    const regionCache = new Map<string, string>();
    const territoryCache = new Map<string, string>();
    const repCache = new Map<string, string>();
    const skuCache = new Map<string, string>();

    let regionsCreated = 0;
    let territoriesCreated = 0;
    let repsCreated = 0;
    let targetsImported = 0;
    let skuVolumesImported = 0;
    let collectionsImported = 0;

    async function ensureRegion(name: string): Promise<string> {
      const cached = regionCache.get(name);
      if (cached) return cached;
      const existing = await prisma.region.findUnique({ where: { name } });
      if (existing) {
        regionCache.set(name, existing.id);
        return existing.id;
      }
      const created = await prisma.region.create({ data: { name } });
      regionsCreated++;
      regionCache.set(name, created.id);
      return created.id;
    }

    async function ensureTerritory(name: string, regionId: string): Promise<string> {
      const cacheKey = `${regionId}:${name}`;
      const cached = territoryCache.get(cacheKey);
      if (cached) return cached;
      const existing = await prisma.territory.findUnique({
        where: { name_regionId: { name, regionId } },
      });
      if (existing) {
        territoryCache.set(cacheKey, existing.id);
        return existing.id;
      }
      const created = await prisma.territory.create({ data: { name, regionId } });
      territoriesCreated++;
      territoryCache.set(cacheKey, created.id);
      return created.id;
    }

    async function ensurePlaceholderRep(
      name: string,
      regionId: string | null,
      territoryId: string | null
    ): Promise<string> {
      const cached = repCache.get(name);
      if (cached) return cached;
      const existing = await prisma.user.findFirst({ where: { name, role: "rep" } });
      if (existing) {
        repCache.set(name, existing.id);
        return existing.id;
      }

      const placeholderPhone = `legacy-${slugifyName(name) || "rep"}-${crypto
        .createHash("sha256")
        .update(name)
        .digest("hex")
        .slice(0, 6)}`;
      const unusablePasswordHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);

      const created = await prisma.user.upsert({
        where: { phone: placeholderPhone },
        update: {},
        create: {
          name,
          phone: placeholderPhone,
          passwordHash: unusablePasswordHash,
          role: "rep",
          active: false,
          regionId,
          territoryId,
        },
      });
      repsCreated++;
      repCache.set(name, created.id);
      return created.id;
    }

    for (const row of payload.repData) {
      const regionName = pickString(row, ["Region", "region", "regionName"]) ?? "Unassigned";
      const territoryName = pickString(row, ["Territory", "territory", "territoryName"]);
      const repName = pickString(row, ["Rep", "Rep_Name", "rep_name", "repName", "Sales_Rep"]);
      const year = pickNumber(row, ["Year", "year"]);
      const month = pickNumber(row, ["Month", "month"]);
      const salesTarget = pickNumber(row, ["Sales_Target", "Target", "salesTarget", "sales_target"]) ?? 0;
      const salesActual = pickNumber(row, ["Sales_Actual", "Actual", "salesActual", "sales_actual"]) ?? 0;
      const collectionTarget = pickNumber(row, [
        "Collection_Target",
        "collectionTarget",
        "collection_target",
      ]);
      const collectionActual =
        pickNumber(row, ["Collection_Actual", "collectionActual", "collection_actual"]) ?? 0;

      if (!repName || !year || !month || month < 1 || month > 12) {
        continue;
      }

      const regionId = await ensureRegion(regionName);
      const territoryId = territoryName ? await ensureTerritory(territoryName, regionId) : null;
      const repId = await ensurePlaceholderRep(repName, regionId, territoryId);

      await prisma.target.upsert({
        where: {
          repId_year_month: {
            repId,
            year: Math.trunc(year),
            month: Math.trunc(month),
          },
        },
        update: {
          regionId,
          territoryId,
          salesTarget,
          salesActual,
          collectionTarget: collectionTarget ?? null,
          collectionActual,
        },
        create: {
          repId,
          regionId,
          territoryId,
          year: Math.trunc(year),
          month: Math.trunc(month),
          salesTarget,
          salesActual,
          collectionTarget: collectionTarget ?? null,
          collectionActual,
        },
      });
      targetsImported++;
    }

    for (const row of payload.skuData) {
      const name = pickString(row, ["SKU", "SKU_Name", "sku_name", "name", "Product"]);
      if (!name) continue;

      const category = pickString(row, ["Category", "category"]);
      const code = pickString(row, ["Code", "SKU_Code", "code", "default_code"]);
      const unitPrice = pickNumber(row, ["Unit_Price", "Price", "unitPrice", "unit_price"]) ?? 0;

      let skuId = skuCache.get(name);
      if (!skuId) {
        const sku = await prisma.sKU.upsert({
          where: { name },
          update: {
            ...(category ? { category } : {}),
            ...(code ? { code } : {}),
            ...(unitPrice > 0 ? { unitPrice } : {}),
          },
          create: {
            name,
            code: code ?? null,
            category: category ?? null,
            unitPrice,
          },
        });
        skuId = sku.id;
        skuCache.set(name, skuId);
      }

      const boxes = pickNumber(row, ["Boxes", "Boxes_Delivered", "Volume", "Quantity", "boxes"]);
      if (boxes !== undefined && boxes > 0) {
        const unitValue = unitPrice;
        await prisma.deliverySKU.create({
          data: {
            skuId,
            boxesDelivered: boxes,
            unitValue,
            lineTotal: Number((boxes * unitValue).toFixed(2)),
          },
        });
      }

      skuVolumesImported++;
    }

    for (const row of payload.dealerData) {
      const regionName = pickString(row, ["Region", "region", "regionName"]) ?? "Unassigned";
      const territoryName = pickString(row, ["Territory", "territory", "territoryName"]);
      const dealerName = pickString(row, ["Dealer", "Distributor", "Outlet", "name"]);
      if (!dealerName || !territoryName) continue;

      const regionId = await ensureRegion(regionName);
      const territoryId = await ensureTerritory(territoryName, regionId);
      const existing = await prisma.outlet.findFirst({
        where: { name: dealerName, territoryId },
      });
      if (!existing) {
        await prisma.outlet.create({
          data: {
            name: dealerName,
            territoryId,
            outletType: "distributor",
          },
        });
      }
    }

    for (const row of payload.collectionsData) {
      const amount = pickNumber(row, ["Amount", "Collected", "amount"]);
      if (amount === undefined || amount <= 0) continue;

      const repName =
        pickString(row, ["Rep", "Rep_Name", "rep_name", "repName"]) ?? "Legacy Import";
      const regionName = pickString(row, ["Region", "region"]) ?? "Unassigned";
      const regionId = await ensureRegion(regionName);
      const repId = await ensurePlaceholderRep(repName, regionId, null);

      const distributorName = pickString(row, ["Distributor", "Dealer", "distributorName"]);
      let distributorId: string | null = null;
      if (distributorName) {
        const dist = await prisma.outlet.findFirst({ where: { name: distributorName } });
        distributorId = dist?.id ?? null;
      }

      const paymentMethod = normalizePaymentMethod(
        pickString(row, ["Payment_Method", "Method", "paymentMethod"])
      );
      const referenceNumber = pickString(row, ["Reference", "Reference_Number", "referenceNumber"]);
      const rawDate = pickString(row, ["Date", "Collection_Date", "collectionDatetime"]);
      const parsedDate = rawDate ? new Date(rawDate) : new Date();
      const collectionDatetime = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

      await prisma.collection.create({
        data: {
          repId,
          distributorId,
          amount,
          paymentMethod,
          referenceNumber: referenceNumber ?? null,
          collectionDatetime,
        },
      });
      collectionsImported++;
    }

    return res.status(201).json({
      regionsCreated,
      territoriesCreated,
      repsCreated,
      targetsImported,
      skuVolumesImported,
      collectionsImported,
    });
  })
);
