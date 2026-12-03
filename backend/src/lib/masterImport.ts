import crypto from "crypto";
import bcrypt from "bcrypt";
import { prisma } from "./prisma";

export type RawMasterRow = Record<string, unknown>;

export interface MasterImportPayload {
  repData: RawMasterRow[];
  skuData?: RawMasterRow[];
  dealerData?: RawMasterRow[];
  collectionsData?: RawMasterRow[];
  weeklySalesData?: RawMasterRow[];
}

export interface MasterImportOptions {
  reconcile?: boolean;
}

export interface MasterImportSummary {
  regionsCreated: number;
  territoriesCreated: number;
  repsCreated: number;
  targetsImported: number;
  skuVolumesImported: number;
  dealerPerformancesImported: number;
  collectionsImported: number;
  weeklySalesImported: number;
}

const REGION_MAP: Array<[string, string]> = [
  ["WESTERN", "Western Kenya"],
  ["EASTERN", "Eastern Kenya"],
  ["CENTRAL", "Central"],
];

function pickField(row: RawMasterRow, aliases: string[]): unknown {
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

function pickString(row: RawMasterRow, aliases: string[]): string | undefined {
  const val = pickField(row, aliases);
  if (val === undefined) return undefined;
  const s = String(val).replace(/\s+/g, " ").trim();
  return s.length > 0 && s.toLowerCase() !== "nan" && s.toLowerCase() !== "none"
    ? s
    : undefined;
}

function pickNumber(row: RawMasterRow, aliases: string[]): number | undefined {
  const val = pickField(row, aliases);
  if (val === undefined) return undefined;
  const n = typeof val === "number" ? val : Number(String(val).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : undefined;
}

function toTitleCase(input: string): string {
  const cleaned = input.replace(/\s+/g, " ").replace(/\s*\/\s*/g, "/").trim();
  return cleaned
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function normalizeRegionName(raw?: string): string {
  if (!raw) return "Unassigned";
  const upper = raw.trim().toUpperCase();
  if (!upper || upper === "NAN" || upper === "NONE") return "Unassigned";
  for (const [needle, canonical] of REGION_MAP) {
    if (upper.includes(needle)) return canonical;
  }
  return toTitleCase(raw);
}

function normalizeTerritoryName(raw?: string): string {
  if (!raw) return "Unassigned";
  return toTitleCase(raw);
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function runInChunks<T>(
  items: T[],
  chunkSize: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    await Promise.all(chunk.map(worker));
  }
}

export async function importMasterPayload(
  payload: MasterImportPayload,
  options: MasterImportOptions = {}
): Promise<MasterImportSummary> {
  const existingRegions = await prisma.region.findMany();
  const regionCache = new Map<string, string>(
    existingRegions.map((r) => [r.name.toLowerCase(), r.id])
  );

  const existingTerritories = await prisma.territory.findMany();
  const territoryCache = new Map<string, string>(
    existingTerritories.map((t) => [`${t.regionId}:${t.name.toLowerCase()}`, t.id])
  );

  const existingReps = await prisma.user.findMany({
    where: { role: "rep" },
    select: { id: true, name: true, regionId: true, territoryId: true },
  });
  const repCache = new Map<string, { id: string; regionId: string | null; territoryId: string | null }>(
    existingReps.map((u) => [u.name.trim().toLowerCase(), u])
  );

  const existingSkus = await prisma.sKU.findMany();
  const skuCache = new Map<string, string>(
    existingSkus.map((s) => [s.name.trim().toUpperCase(), s.id])
  );

  const existingOutlets = await prisma.outlet.findMany({
    select: {
      id: true,
      name: true,
      territoryId: true,
      assignedRepId: true,
      territory: { select: { regionId: true } },
    },
  });
  const outletCache = new Map<
    string,
    { id: string; territoryId: string; assignedRepId: string | null }
  >();
  const outletById = new Map<
    string,
    { id: string; territoryId: string; assignedRepId: string | null }
  >();
  for (const o of existingOutlets) {
    const regId = o.territory?.regionId ?? o.territoryId;
    const key = `${regId}:${o.name.trim().toLowerCase()}`;
    const entry = {
      id: o.id,
      territoryId: o.territoryId,
      assignedRepId: o.assignedRepId ?? null,
    };
    if (!outletCache.has(key)) {
      outletCache.set(key, entry);
    }
    outletById.set(o.id, entry);
  }

  let regionsCreated = 0;
  let territoriesCreated = 0;
  let repsCreated = 0;
  let targetsImported = 0;
  let skuVolumesImported = 0;
  let dealerPerformancesImported = 0;
  let collectionsImported = 0;
  let weeklySalesImported = 0;

  async function ensureRegion(rawName?: string): Promise<string> {
    const name = normalizeRegionName(rawName);
    const key = name.toLowerCase();
    const cached = regionCache.get(key);
    if (cached) return cached;

    const created = await prisma.region.create({ data: { name } });
    regionsCreated++;
    regionCache.set(key, created.id);
    return created.id;
  }

  async function ensureTerritory(rawName: string | undefined, regionId: string): Promise<string> {
    const name = normalizeTerritoryName(rawName);
    const key = `${regionId}:${name.toLowerCase()}`;
    const cached = territoryCache.get(key);
    if (cached) return cached;

    const created = await prisma.territory.create({ data: { name, regionId } });
    territoriesCreated++;
    territoryCache.set(key, created.id);
    return created.id;
  }

  async function ensureRep(
    rawName: string,
    regionId: string | null,
    territoryId: string | null
  ): Promise<string> {
    const name = toTitleCase(rawName);
    const key = name.toLowerCase();
    const cached = repCache.get(key);
    if (cached) {
      if (
        (regionId && cached.regionId !== regionId) ||
        (territoryId && cached.territoryId !== territoryId)
      ) {
        await prisma.user.update({
          where: { id: cached.id },
          data: {
            ...(regionId ? { regionId } : {}),
            ...(territoryId ? { territoryId } : {}),
          },
        });
        cached.regionId = regionId ?? cached.regionId;
        cached.territoryId = territoryId ?? cached.territoryId;
      }
      return cached.id;
    }

    const placeholderPhone = `legacy-${slugifyName(name) || "rep"}-${crypto
      .createHash("sha256")
      .update(name)
      .digest("hex")
      .slice(0, 6)}`;
    const unusablePasswordHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 6);

    const created = await prisma.user.upsert({
      where: { phone: placeholderPhone },
      update: {
        ...(regionId ? { regionId } : {}),
        ...(territoryId ? { territoryId } : {}),
      },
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
    repCache.set(key, {
      id: created.id,
      regionId: created.regionId,
      territoryId: created.territoryId,
    });
    return created.id;
  }

  async function ensureSku(rawName: string, category?: string, code?: string, unitPrice = 0): Promise<string> {
    const name = rawName.replace(/\s+/g, " ").trim().toUpperCase();
    const cached = skuCache.get(name);
    if (cached) return cached;

    const created = await prisma.sKU.upsert({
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
        uom: "case",
        unitPrice,
      },
    });
    skuCache.set(name, created.id);
    return created.id;
  }

  async function ensureDistributor(
    rawName: string,
    regionId: string,
    territoryId: string,
    repId: string | null
  ): Promise<string> {
    const name = toTitleCase(rawName);
    const key = `${regionId}:${name.toLowerCase()}`;
    const cached = outletCache.get(key);
    if (cached) return cached.id;

    const created = await prisma.outlet.create({
      data: {
        name,
        territoryId,
        assignedRepId: repId,
        outletType: "distributor",
        status: "active",
      },
    });
    const entry = {
      id: created.id,
      territoryId: created.territoryId ?? territoryId,
      assignedRepId: created.assignedRepId ?? repId,
    };
    outletCache.set(key, entry);
    outletById.set(created.id, entry);
    return created.id;
  }

  const latestOutletAssignment = new Map<
    string,
    {
      ym: number;
      preferDealer: boolean;
      hasActivity: boolean;
      territoryId: string;
      repId: string | null;
    }
  >();

  function recordOutletAssignment(params: {
    distributorId: string;
    year: number;
    month: number;
    preferDealer: boolean;
    hasActivity: boolean;
    territoryId: string;
    repId: string | null;
  }): void {
    const ym = params.year * 100 + params.month;
    const prev = latestOutletAssignment.get(params.distributorId);
    if (!prev) {
      latestOutletAssignment.set(params.distributorId, {
        ym,
        preferDealer: params.preferDealer,
        hasActivity: params.hasActivity,
        territoryId: params.territoryId,
        repId: params.repId,
      });
      return;
    }
    const shouldReplace =
      ym > prev.ym ||
      (ym === prev.ym &&
        ((params.preferDealer && !prev.preferDealer) ||
          (params.preferDealer === prev.preferDealer &&
            params.hasActivity &&
            !prev.hasActivity)));
    if (shouldReplace) {
      latestOutletAssignment.set(params.distributorId, {
        ym,
        preferDealer: params.preferDealer,
        hasActivity: params.hasActivity,
        territoryId: params.territoryId,
        repId: params.repId,
      });
    }
  }

  const importedTargetKeys = new Set<string>();
  const syncedTargetPeriods = new Set<string>();
  const repTargetsFromStep1 = new Map<
    string,
    { repId: string; year: number; month: number; hasExplicitCollection: boolean }
  >();

  // 1. Rep_Data -> Region, Territory, Rep, Target
  for (const row of payload.repData) {
    const repName = pickString(row, ["Rep", "Rep_Name", "rep_name", "repName", "Sales_Rep"]);
    const year = pickNumber(row, ["Year", "year"]);
    const month = pickNumber(row, ["Month", "month"]);
    if (!repName || !year || !month || month < 1 || month > 12) continue;

    const y = Math.trunc(year);
    const m = Math.trunc(month);
    const regionId = await ensureRegion(pickString(row, ["Region", "region", "regionName"]));
    const territoryName = pickString(row, ["Territory", "territory", "territoryName"]);
    const territoryId = territoryName ? await ensureTerritory(territoryName, regionId) : null;
    const repId = await ensureRep(repName, regionId, territoryId);

    const salesTarget =
      pickNumber(row, ["Sales_Target", "Target", "salesTarget", "sales_target"]) ?? 0;
    const salesActual =
      pickNumber(row, ["Sales_Actual", "Actual", "salesActual", "sales_actual"]) ?? 0;
    const collectionTarget = pickNumber(row, [
      "Collection_Target",
      "collectionTarget",
      "collection_target",
    ]);
    const collectionActual = pickNumber(row, [
      "Collection_Actual",
      "collectionActual",
      "collection_actual",
    ]);

    await prisma.target.upsert({
      where: {
        repId_year_month: {
          repId,
          year: y,
          month: m,
        },
      },
      update: {
        regionId,
        territoryId,
        salesTarget,
        salesActual,
        ...(collectionTarget !== undefined ? { collectionTarget } : {}),
        ...(collectionActual !== undefined ? { collectionActual } : {}),
      },
      create: {
        repId,
        regionId,
        territoryId,
        year: y,
        month: m,
        salesTarget,
        salesActual,
        collectionTarget: collectionTarget ?? null,
        collectionActual: collectionActual ?? 0,
      },
    });
    const targetKey = `${repId}:${y}:${m}`;
    importedTargetKeys.add(targetKey);
    syncedTargetPeriods.add(`${y}:${m}`);
    repTargetsFromStep1.set(targetKey, {
      repId,
      year: y,
      month: m,
      hasExplicitCollection: collectionTarget !== undefined || collectionActual !== undefined,
    });
    targetsImported++;
  }

  // 2. SKU_Data -> SKU + SkuMonthlyVolume
  const skuAgg = new Map<
    string,
    {
      skuId: string;
      repId: string;
      regionId: string;
      territoryId: string | null;
      year: number;
      month: number;
      volume: number;
    }
  >();

  for (const row of payload.skuData ?? []) {
    const skuName = pickString(row, ["SKU", "SKU_Name", "sku_name", "skuName", "name", "Product"]);
    if (!skuName) continue;

    const category = pickString(row, ["Category", "category"]);
    const code = pickString(row, ["Code", "SKU_Code", "code", "default_code"]);
    const unitPrice = pickNumber(row, ["Unit_Price", "Price", "unitPrice", "unit_price"]) ?? 0;
    const skuId = await ensureSku(skuName, category, code, unitPrice);

    const repName = pickString(row, ["Rep", "Rep_Name", "rep_name", "repName"]);
    const year = pickNumber(row, ["Year", "year"]);
    const month = pickNumber(row, ["Month", "month"]);
    const volume = pickNumber(row, ["Volume", "Boxes", "Boxes_Delivered", "volume", "boxes"]) ?? 0;

    if (!repName || !year || !month || month < 1 || month > 12) continue;

    const regionId = await ensureRegion(pickString(row, ["Region", "region"]));
    const territoryName = pickString(row, ["Territory", "territory"]);
    const territoryId = territoryName ? await ensureTerritory(territoryName, regionId) : null;
    const repId = await ensureRep(repName, regionId, territoryId);

    const y = Math.trunc(year);
    const m = Math.trunc(month);
    const key = `${repId}:${skuId}:${y}:${m}`;
    const prev = skuAgg.get(key);
    if (prev) {
      prev.volume += volume;
    } else {
      skuAgg.set(key, { skuId, repId, regionId, territoryId, year: y, month: m, volume });
    }
  }

  await runInChunks(Array.from(skuAgg.values()), 15, async (item) => {
    await prisma.skuMonthlyVolume.upsert({
      where: {
        repId_skuId_year_month: {
          repId: item.repId,
          skuId: item.skuId,
          year: item.year,
          month: item.month,
        },
      },
      update: {
        regionId: item.regionId,
        territoryId: item.territoryId,
        volume: item.volume,
      },
      create: item,
    });
    skuVolumesImported++;
  });

  // 3. Dealer_Data -> Outlet (distributor) + DealerMonthlyPerformance
  const dealerAgg = new Map<
    string,
    {
      distributorId: string;
      repId: string | null;
      regionId: string;
      territoryId: string;
      year: number;
      month: number;
      target: number;
      actual: number;
    }
  >();

  for (const row of payload.dealerData ?? []) {
    const dealerName = pickString(row, [
      "Distributor",
      "Dealer",
      "distributorName",
      "Outlet",
      "name",
    ]);
    const year = pickNumber(row, ["Year", "year"]);
    const month = pickNumber(row, ["Month", "month"]);
    if (!dealerName || !year || !month || month < 1 || month > 12) continue;

    const regionId = await ensureRegion(pickString(row, ["Region", "region", "regionName"]));
    const territoryId = await ensureTerritory(
      pickString(row, ["Territory", "territory", "territoryName"]),
      regionId
    );
    const repName = pickString(row, ["Rep", "Rep_Name", "rep_name", "repName"]);
    const repId = repName ? await ensureRep(repName, regionId, territoryId) : null;
    const distributorId = await ensureDistributor(dealerName, regionId, territoryId, repId);

    const target = pickNumber(row, ["Target", "target"]) ?? 0;
    const actual = pickNumber(row, ["Actual", "actual"]) ?? 0;
    const y = Math.trunc(year);
    const m = Math.trunc(month);
    const key = `${distributorId}:${y}:${m}`;

    recordOutletAssignment({
      distributorId,
      year: y,
      month: m,
      preferDealer: true,
      hasActivity: actual > 0 || target > 0,
      territoryId,
      repId,
    });

    const prev = dealerAgg.get(key);
    if (prev) {
      prev.target += target;
      prev.actual += actual;
      if (actual > 0 && repId) {
        prev.repId = repId;
        prev.territoryId = territoryId;
      }
    } else {
      dealerAgg.set(key, {
        distributorId,
        repId,
        regionId,
        territoryId,
        year: y,
        month: m,
        target,
        actual,
      });
    }
  }

  await runInChunks(Array.from(dealerAgg.values()), 15, async (item) => {
    await prisma.dealerMonthlyPerformance.upsert({
      where: {
        distributorId_year_month: {
          distributorId: item.distributorId,
          year: item.year,
          month: item.month,
        },
      },
      update: {
        repId: item.repId,
        regionId: item.regionId,
        territoryId: item.territoryId,
        target: item.target,
        actual: item.actual,
      },
      create: item,
    });
    dealerPerformancesImported++;
  });

  // 4. Distributor_Collections -> DistributorCollectionMonthly + Target collection totals
  const colAgg = new Map<
    string,
    {
      distributorId: string;
      repId: string | null;
      regionId: string;
      territoryId: string;
      year: number;
      month: number;
      salesBilled: number;
      collectionsReceived: number;
    }
  >();
  const repColTotals = new Map<
    string,
    { repId: string; regionId: string; territoryId: string; year: number; month: number; salesBilled: number; collectionsReceived: number }
  >();

  for (const row of payload.collectionsData ?? []) {
    const distributorName = pickString(row, [
      "Distributor",
      "Dealer",
      "distributorName",
      "Outlet",
    ]);
    const year = pickNumber(row, ["Year", "year"]);
    const month = pickNumber(row, ["Month", "month"]);
    if (!distributorName || !year || !month || month < 1 || month > 12) continue;

    const regionId = await ensureRegion(pickString(row, ["Region", "region"]));
    const territoryId = await ensureTerritory(
      pickString(row, ["Territory", "territory"]),
      regionId
    );
    const repName = pickString(row, ["Rep", "Rep_Name", "rep_name", "repName"]);
    const repId = repName ? await ensureRep(repName, regionId, territoryId) : null;
    const distributorId = await ensureDistributor(distributorName, regionId, territoryId, repId);

    const salesBilled = pickNumber(row, ["Sales", "salesBilled", "sales"]) ?? 0;
    const collectionsReceived =
      pickNumber(row, ["Collections", "collectionsReceived", "Amount", "Collected", "amount"]) ?? 0;
    const y = Math.trunc(year);
    const m = Math.trunc(month);

    recordOutletAssignment({
      distributorId,
      year: y,
      month: m,
      preferDealer: false,
      hasActivity: salesBilled > 0 || collectionsReceived > 0,
      territoryId,
      repId,
    });

    const key = `${distributorId}:${y}:${m}`;
    const prev = colAgg.get(key);
    if (prev) {
      prev.salesBilled += salesBilled;
      prev.collectionsReceived += collectionsReceived;
      if ((salesBilled > 0 || collectionsReceived > 0) && repId) {
        prev.repId = repId;
        prev.territoryId = territoryId;
      }
    } else {
      colAgg.set(key, {
        distributorId,
        repId,
        regionId,
        territoryId,
        year: y,
        month: m,
        salesBilled,
        collectionsReceived,
      });
    }

    if (repId) {
      const repKey = `${repId}:${y}:${m}`;
      const rPrev = repColTotals.get(repKey);
      if (rPrev) {
        rPrev.salesBilled += salesBilled;
        rPrev.collectionsReceived += collectionsReceived;
      } else {
        repColTotals.set(repKey, {
          repId,
          regionId,
          territoryId,
          year: y,
          month: m,
          salesBilled,
          collectionsReceived,
        });
      }
    }
  }

  await runInChunks(Array.from(colAgg.values()), 15, async (item) => {
    await prisma.distributorCollectionMonthly.upsert({
      where: {
        distributorId_year_month: {
          distributorId: item.distributorId,
          year: item.year,
          month: item.month,
        },
      },
      update: {
        repId: item.repId,
        regionId: item.regionId,
        territoryId: item.territoryId,
        salesBilled: item.salesBilled,
        collectionsReceived: item.collectionsReceived,
      },
      create: item,
    });
    collectionsImported++;
  });

  // Update distributor Outlet records to reflect their latest territory & rep going forward
  const outletAssignmentUpdates: Array<{
    id: string;
    territoryId: string;
    assignedRepId: string | null;
  }> = [];
  for (const [distributorId, latest] of latestOutletAssignment.entries()) {
    const existing = outletById.get(distributorId);
    if (
      existing &&
      (existing.territoryId !== latest.territoryId ||
        existing.assignedRepId !== latest.repId)
    ) {
      outletAssignmentUpdates.push({
        id: distributorId,
        territoryId: latest.territoryId,
        assignedRepId: latest.repId,
      });
    }
  }
  await runInChunks(outletAssignmentUpdates, 15, async (u) => {
    await prisma.outlet.update({
      where: { id: u.id },
      data: {
        territoryId: u.territoryId,
        assignedRepId: u.assignedRepId,
      },
    });
  });

  // Roll up KES billed & collected onto Target rows so achievement & collection rates align.
  await runInChunks(Array.from(repColTotals.values()), 15, async (r) => {
    await prisma.target.upsert({
      where: {
        repId_year_month: {
          repId: r.repId,
          year: r.year,
          month: r.month,
        },
      },
      update: {
        collectionTarget: r.salesBilled,
        collectionActual: r.collectionsReceived,
      },
      create: {
        repId: r.repId,
        regionId: r.regionId,
        territoryId: r.territoryId,
        year: r.year,
        month: r.month,
        salesTarget: 0,
        salesActual: 0,
        collectionTarget: r.salesBilled,
        collectionActual: r.collectionsReceived,
      },
    });
    importedTargetKeys.add(`${r.repId}:${r.year}:${r.month}`);
    syncedTargetPeriods.add(`${r.year}:${r.month}`);
  });

  // 5. Weekly_Sales -> WeeklySales
  const importedWeeklyKeys = new Set<string>();
  for (const row of payload.weeklySalesData ?? []) {
    const repName = pickString(row, ["Rep", "Rep_Name", "rep_name", "repName"]);
    const year = pickNumber(row, ["Year", "year"]);
    const month = pickNumber(row, ["Month", "month"]);
    const week = pickNumber(row, ["Week", "week"]);
    if (!repName || !year || !month || !week || month < 1 || month > 12 || week < 1) {
      continue;
    }

    const y = Math.trunc(year);
    const m = Math.trunc(month);
    const w = Math.trunc(week);
    const regionId = await ensureRegion(pickString(row, ["Region", "region"]));
    const territoryName = pickString(row, ["Territory", "territory"]);
    const territoryId = territoryName ? await ensureTerritory(territoryName, regionId) : null;
    const repId = await ensureRep(repName, regionId, territoryId);
    const sales = pickNumber(row, ["Sales", "sales", "Actual"]) ?? 0;

    await prisma.weeklySales.upsert({
      where: {
        repId_year_month_week: {
          repId,
          year: y,
          month: m,
          week: w,
        },
      },
      update: {
        regionId,
        territoryId,
        sales,
      },
      create: {
        repId,
        regionId,
        territoryId,
        year: y,
        month: m,
        week: w,
        sales,
      },
    });
    importedWeeklyKeys.add(`${repId}:${y}:${m}:${w}`);
    weeklySalesImported++;
  }

  // 6. Optional reconciliation: prune stale rows removed or re-keyed in Master Excel
  if (options.reconcile) {
    let prunedTargets = 0;
    let resetCollections = 0;
    let prunedSkus = 0;
    let prunedDealers = 0;
    let prunedCollections = 0;
    let prunedWeekly = 0;

    if (syncedTargetPeriods.size > 0) {
      const periodFilters = Array.from(syncedTargetPeriods).map((period) => {
        const [y, m] = period.split(":").map(Number);
        return { year: y, month: m };
      });
      const existingTargets = await prisma.target.findMany({
        where: { repId: { not: null }, OR: periodFilters },
        select: {
          id: true,
          repId: true,
          year: true,
          month: true,
          collectionTarget: true,
          collectionActual: true,
        },
      });

      const staleTargetIds: string[] = [];
      const resetTargetIds: string[] = [];

      for (const t of existingTargets) {
        if (!t.repId) continue;
        const key = `${t.repId}:${t.year}:${t.month}`;
        if (!importedTargetKeys.has(key)) {
          staleTargetIds.push(t.id);
          continue;
        }
        if (payload.collectionsData !== undefined) {
          const step1 = repTargetsFromStep1.get(key);
          if (
            step1 &&
            !step1.hasExplicitCollection &&
            !repColTotals.has(key) &&
            (t.collectionTarget !== null ||
              (t.collectionActual !== null && Number(t.collectionActual) !== 0))
          ) {
            resetTargetIds.push(t.id);
          }
        }
      }

      if (staleTargetIds.length > 0) {
        const res = await prisma.target.deleteMany({
          where: { id: { in: staleTargetIds } },
        });
        prunedTargets = res.count;
      }

      if (resetTargetIds.length > 0) {
        await runInChunks(resetTargetIds, 15, async (id) => {
          await prisma.target.update({
            where: { id },
            data: { collectionTarget: null, collectionActual: 0 },
          });
        });
        resetCollections = resetTargetIds.length;
      }
    }

    if (payload.skuData !== undefined) {
      const existingSkus = await prisma.skuMonthlyVolume.findMany({
        select: { id: true, repId: true, skuId: true, year: true, month: true },
      });
      const staleSkuIds = existingSkus
        .filter((s) => !s.repId || !skuAgg.has(`${s.repId}:${s.skuId}:${s.year}:${s.month}`))
        .map((s) => s.id);
      if (staleSkuIds.length > 0) {
        const res = await prisma.skuMonthlyVolume.deleteMany({
          where: { id: { in: staleSkuIds } },
        });
        prunedSkus = res.count;
      }
    }

    if (payload.dealerData !== undefined) {
      const existingDealers = await prisma.dealerMonthlyPerformance.findMany({
        select: { id: true, distributorId: true, year: true, month: true },
      });
      const staleDealerIds = existingDealers
        .filter((d) => !dealerAgg.has(`${d.distributorId}:${d.year}:${d.month}`))
        .map((d) => d.id);
      if (staleDealerIds.length > 0) {
        const res = await prisma.dealerMonthlyPerformance.deleteMany({
          where: { id: { in: staleDealerIds } },
        });
        prunedDealers = res.count;
      }
    }

    if (payload.collectionsData !== undefined) {
      const existingCols = await prisma.distributorCollectionMonthly.findMany({
        select: { id: true, distributorId: true, year: true, month: true },
      });
      const staleColIds = existingCols
        .filter((c) => !colAgg.has(`${c.distributorId}:${c.year}:${c.month}`))
        .map((c) => c.id);
      if (staleColIds.length > 0) {
        const res = await prisma.distributorCollectionMonthly.deleteMany({
          where: { id: { in: staleColIds } },
        });
        prunedCollections = res.count;
      }
    }

    if (payload.weeklySalesData !== undefined) {
      const existingWeekly = await prisma.weeklySales.findMany({
        select: { id: true, repId: true, year: true, month: true, week: true },
      });
      const staleWeeklyIds = existingWeekly
        .filter((w) => !importedWeeklyKeys.has(`${w.repId}:${w.year}:${w.month}:${w.week}`))
        .map((w) => w.id);
      if (staleWeeklyIds.length > 0) {
        const res = await prisma.weeklySales.deleteMany({
          where: { id: { in: staleWeeklyIds } },
        });
        prunedWeekly = res.count;
      }
    }

    const deletedOrphanReps = await prisma.user.deleteMany({
      where: {
        role: "rep",
        active: false,
        phone: { startsWith: "legacy-" },
        targets: { none: {} },
        skuMonthlyVolumes: { none: {} },
        dealerPerformances: { none: {} },
        distributorCollections: { none: {} },
        weeklySales: { none: {} },
        outlets: { none: {} },
        visits: { none: {} },
        deliveries: { none: {} },
        collections: { none: {} },
        syncLogs: { none: {} },
      },
    });

    const deletedOrphanOutlets = await prisma.outlet.deleteMany({
      where: {
        outletType: "distributor",
        externalId: null,
        dealerMonthlyPerformances: { none: {} },
        distributorMonthlySummary: { none: {} },
        visits: { none: {} },
        deliveries: { none: {} },
        collections: { none: {} },
        distributorCollections: { none: {} },
        childOutlets: { none: {} },
      },
    });

    const totalPruned =
      prunedTargets +
      resetCollections +
      prunedSkus +
      prunedDealers +
      prunedCollections +
      prunedWeekly +
      deletedOrphanReps.count +
      deletedOrphanOutlets.count;
    if (totalPruned > 0) {
      console.log(
        `[masterImport] Reconciled stale records: ` +
          `${prunedTargets} targets, ${resetCollections} target collections reset, ` +
          `${prunedSkus} SKU rows, ${prunedDealers} dealer rows, ` +
          `${prunedCollections} collection rows, ${prunedWeekly} weekly rows, ` +
          `${deletedOrphanReps.count} orphaned legacy reps, ` +
          `${deletedOrphanOutlets.count} orphaned distributor outlets`
      );
    }
  }

  return {
    regionsCreated,
    territoriesCreated,
    repsCreated,
    targetsImported,
    skuVolumesImported,
    dealerPerformancesImported,
    collectionsImported,
    weeklySalesImported,
  };
}
