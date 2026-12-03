import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import {
  analyzeMomDrivers,
  buildAnomalyReps,
  MomRepDelta,
} from "../lib/momAnalysis";
import {
  classifyCollectionRate,
  classifyDistributorActivity,
  computeOverallAppraisal,
  getQuarterInfo,
  scoreCollectionRate,
  scoreOutletGrowth,
  scoreSalesKpi,
} from "../lib/reportMath";
import { requireAuth, requireRole, AuthedRequest } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

const execFileAsync = promisify(execFile);

const MONTH_NAMES = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

const periodQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  regionId: z.string().uuid().optional(),
  region: z.string().trim().min(1).optional(),
});

const churnQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  activeThreshold: z.coerce.number().int().min(1).max(3).default(2),
  regionId: z.string().uuid().optional(),
  region: z.string().trim().min(1).optional(),
});

const volumeTrendsQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  regionId: z.string().uuid().optional(),
  region: z.string().trim().min(1).optional(),
  repId: z.string().uuid().optional(),
  months: z.coerce.number().int().min(2).max(24).default(12),
});

const exportQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  regenerate: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

const appraisalsQuerySchema = z.object({
  periodType: z.enum(["quarterly", "yearly"]).default("quarterly"),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  quarter: z.coerce.number().int().min(1).max(4).optional(),
});

function buildRepRegionScope(
  user: NonNullable<AuthedRequest["user"]>
): { repId?: string; regionId?: string } {
  const { role, id, regionId } = user;
  if (role === "rep") return { repId: id };
  if (role === "regional_manager") return { regionId: regionId ?? "__none__" };
  if (role === "national_manager" || role === "csuite" || role === "admin") return {};
  return { repId: id };
}

function buildOutletScopeWhere(
  user: NonNullable<AuthedRequest["user"]>
): Prisma.OutletWhereInput {
  const { role, id, regionId } = user;
  if (role === "rep") return { assignedRepId: id };
  if (role === "regional_manager") return { territory: { regionId: regionId ?? "__none__" } };
  if (role === "national_manager" || role === "csuite" || role === "admin") return {};
  return { assignedRepId: id };
}

function getMonthBounds(year?: number, month?: number) {
  const now = new Date();
  const y = year ?? now.getUTCFullYear();
  const m = month ?? now.getUTCMonth() + 1;
  const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
  return { year: y, month: m, start, end };
}

async function resolveRegionFilter(
  regionId?: string,
  regionName?: string
): Promise<{ id: string | null; name: string | null }> {
  if (regionId) {
    const reg = await prisma.region.findUnique({
      where: { id: regionId },
      select: { id: true, name: true },
    });
    return { id: reg?.id ?? "__none__", name: reg?.name ?? regionId };
  }
  if (regionName) {
    const reg = await prisma.region.findFirst({
      where: { name: { equals: regionName, mode: "insensitive" } },
      select: { id: true, name: true },
    });
    return { id: reg?.id ?? "__none__", name: reg?.name ?? regionName };
  }
  return { id: null, name: null };
}

function addNestedVolume(
  outer: Map<string, Map<string, number>>,
  outerKey: string | null | undefined,
  innerKey: string | null | undefined,
  amount: number
): void {
  if (!outerKey || !innerKey || amount === 0) return;
  let inner = outer.get(outerKey);
  if (!inner) {
    inner = new Map<string, number>();
    outer.set(outerKey, inner);
  }
  inner.set(innerKey, (inner.get(innerKey) ?? 0) + amount);
}

function mergeScopedMaps(
  byKey: Map<string, Map<string, number>>,
  allowedKeys: string[] | null
): Map<string, number> {
  const merged = new Map<string, number>();
  for (const [k, inner] of byKey.entries()) {
    if (allowedKeys !== null && !allowedKeys.includes(k)) continue;
    for (const [name, vol] of inner.entries()) {
      merged.set(name, (merged.get(name) ?? 0) + vol);
    }
  }
  return merged;
}

function aggregateTargets(
  rows: Array<{
    salesTarget: Prisma.Decimal;
    salesActual: Prisma.Decimal;
    collectionTarget: Prisma.Decimal | null;
    collectionActual: Prisma.Decimal | null;
  }>
) {
  let salesTarget = 0;
  let salesActual = 0;
  let collectionTarget = 0;
  let collectionActual = 0;

  for (const r of rows) {
    salesTarget += Number(r.salesTarget);
    salesActual += Number(r.salesActual);
    collectionTarget += r.collectionTarget ? Number(r.collectionTarget) : 0;
    collectionActual += r.collectionActual ? Number(r.collectionActual) : 0;
  }

  return {
    salesTarget,
    salesActual,
    achievementPct: salesTarget > 0 ? salesActual / salesTarget : null,
    collectionTarget: collectionTarget > 0 ? collectionTarget : null,
    collectionActual,
    collectionRate: collectionTarget > 0 ? collectionActual / collectionTarget : null,
  };
}

function resolveReportRunnerPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "../scripts/run_monthly_report.py"),
    path.resolve(process.cwd(), "scripts/run_monthly_report.py"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function resolveDefaultReportScriptPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "../scripts/monthly_report_generator.py"),
    path.resolve(process.cwd(), "scripts/monthly_report_generator.py"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return "";
}

// Available reporting periods discovered from Target records.
reportsRouter.get(
  "/periods",
  asyncHandler(async (_req, res) => {
    const distinct = await prisma.target.findMany({
      distinct: ["year", "month"],
      select: { year: true, month: true },
      orderBy: [{ year: "desc" }, { month: "desc" }],
    });
    return res.json({
      periods: distinct,
      latest: distinct[0] ?? null,
    });
  })
);

// MTD/QTD achievement per rep — role-scoped.
reportsRouter.get(
  "/achievement",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const now = new Date();
    const y = query.year ?? now.getFullYear();
    const m = query.month ?? now.getMonth() + 1;
    const priorMonth = m === 1 ? 12 : m - 1;
    const priorYear = m === 1 ? y - 1 : y;

    const scopeWhere = buildRepRegionScope(req.user!);

    const [targets, priorTargets, currDealers, priorDealers, currSkus, priorSkus] =
      await Promise.all([
        prisma.target.findMany({
          where: { year: y, month: m, ...scopeWhere },
          include: { rep: true, region: true, territory: true },
          orderBy: [{ salesActual: "desc" }],
        }),
        prisma.target.findMany({
          where: { year: priorYear, month: priorMonth, ...scopeWhere },
          select: { repId: true, salesActual: true },
        }),
        prisma.dealerMonthlyPerformance.findMany({
          where: { year: y, month: m, ...scopeWhere },
          include: { distributor: { select: { name: true } } },
        }),
        prisma.dealerMonthlyPerformance.findMany({
          where: { year: priorYear, month: priorMonth, ...scopeWhere },
          include: { distributor: { select: { name: true } } },
        }),
        prisma.skuMonthlyVolume.findMany({
          where: { year: y, month: m, ...scopeWhere },
          include: { sku: { select: { name: true } } },
        }),
        prisma.skuMonthlyVolume.findMany({
          where: { year: priorYear, month: priorMonth, ...scopeWhere },
          include: { sku: { select: { name: true } } },
        }),
      ]);

    const priorByRep = new Map<string, number>();
    for (const p of priorTargets) {
      if (!p.repId) continue;
      priorByRep.set(p.repId, (priorByRep.get(p.repId) ?? 0) + Number(p.salesActual));
    }

    const currDealersByRep = new Map<string, Map<string, number>>();
    for (const d of currDealers) {
      addNestedVolume(currDealersByRep, d.repId, d.distributor?.name, Number(d.actual));
    }
    const priorDealersByRep = new Map<string, Map<string, number>>();
    for (const d of priorDealers) {
      addNestedVolume(priorDealersByRep, d.repId, d.distributor?.name, Number(d.actual));
    }
    const currSkusByRep = new Map<string, Map<string, number>>();
    for (const s of currSkus) {
      addNestedVolume(currSkusByRep, s.repId, s.sku?.name, Number(s.volume));
    }
    const priorSkusByRep = new Map<string, Map<string, number>>();
    for (const s of priorSkus) {
      addNestedVolume(priorSkusByRep, s.repId, s.sku?.name, Number(s.volume));
    }

    const rows = targets.map((t) => {
      const salesTarget = Number(t.salesTarget);
      const salesActual = Number(t.salesActual);
      const collectionTarget = t.collectionTarget ? Number(t.collectionTarget) : null;
      const collectionActual = t.collectionActual ? Number(t.collectionActual) : 0;
      const priorActual = t.repId ? priorByRep.get(t.repId) ?? 0 : 0;
      const momPct = priorActual > 0 ? (salesActual - priorActual) / priorActual : null;
      const driver = t.repId
        ? analyzeMomDrivers({
            priorActual,
            currActual: salesActual,
            priorDealers: priorDealersByRep.get(t.repId),
            currDealers: currDealersByRep.get(t.repId),
            priorSkus: priorSkusByRep.get(t.repId),
            currSkus: currSkusByRep.get(t.repId),
            includeRepNames: false,
          })
        : { isAnomaly: false, severity: "normal" as const, reason: null };

      return {
        repId: t.repId,
        repName: t.rep?.name,
        region: t.region?.name,
        territory: t.territory?.name,
        salesTarget,
        salesActual,
        achievementPct: salesTarget > 0 ? salesActual / salesTarget : null,
        collectionRate:
          collectionTarget && collectionTarget > 0
            ? collectionActual / collectionTarget
            : null,
        priorActual,
        momPct,
        isMomAnomaly: driver.isAnomaly,
        momSeverity: driver.severity,
        momReason: driver.reason,
      };
    });

    return res.json({ year: y, month: m, rows });
  })
);

// Live MTD / QTD / YTD summary computed from Target records using legacy quarter rules.
reportsRouter.get(
  "/summary",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getFullYear();
    const month = query.month ?? now.getMonth() + 1;
    const quarterInfo = getQuarterInfo(year, month);
    const scopeWhere = buildRepRegionScope(req.user!);

    const [ytdTargets, baselineTargets] = await Promise.all([
      prisma.target.findMany({
        where: { ...scopeWhere, year, month: { lte: month } },
      }),
      prisma.target.findMany({
        where: {
          ...scopeWhere,
          year: quarterInfo.baselineYear,
          month: quarterInfo.baselineMonth,
        },
      }),
    ]);

    const mtdTargets = ytdTargets.filter((t) => t.month === month);
    const qtdTargets = ytdTargets.filter(
      (t) => t.month >= quarterInfo.startMonth && t.month <= month
    );

    const mtd = aggregateTargets(mtdTargets);
    const qtd = aggregateTargets(qtdTargets);
    const ytd = aggregateTargets(ytdTargets);
    const baseline = aggregateTargets(baselineTargets);

    return res.json({
      year,
      month,
      quarter: `Q${quarterInfo.quarter}`,
      baselinePeriod: {
        year: quarterInfo.baselineYear,
        month: quarterInfo.baselineMonth,
        salesActual: baseline.salesActual,
      },
      mtd,
      qtd,
      ytd,
      collectionActionTier: classifyCollectionRate(mtd.collectionRate),
    });
  })
);

// Aggregated regional & global comparison visible to all roles (no cross-region rep PII).
reportsRouter.get(
  "/regional-comparison",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getFullYear();
    const month = query.month ?? now.getMonth() + 1;
    const quarterInfo = getQuarterInfo(year, month);

    const priorMonth = month === 1 ? 12 : month - 1;
    const priorYear = month === 1 ? year - 1 : year;
    const actor = req.user!;
    const canSeeAllRepNames =
      actor.role === "csuite" || actor.role === "national_manager" || actor.role === "admin";

    const [
      regions,
      ytdTargets,
      priorTargets,
      ytdCollections,
      priorCollections,
      currDealers,
      priorDealers,
      currSkus,
      priorSkus,
    ] = await Promise.all([
      prisma.region.findMany({ orderBy: { name: "asc" } }),
      prisma.target.findMany({
        where: { year, month: { lte: month } },
        include: { rep: { select: { id: true, name: true } } },
      }),
      prisma.target.findMany({
        where: { year: priorYear, month: priorMonth },
        include: { rep: { select: { id: true, name: true } } },
      }),
      prisma.distributorCollectionMonthly.findMany({
        where: { year, month: { lte: month } },
      }),
      prisma.distributorCollectionMonthly.findMany({
        where: { year: priorYear, month: priorMonth },
      }),
      prisma.dealerMonthlyPerformance.findMany({
        where: { year, month },
        include: { distributor: { select: { name: true } } },
      }),
      prisma.dealerMonthlyPerformance.findMany({
        where: { year: priorYear, month: priorMonth },
        include: { distributor: { select: { name: true } } },
      }),
      prisma.skuMonthlyVolume.findMany({
        where: { year, month },
        include: { sku: { select: { name: true } } },
      }),
      prisma.skuMonthlyVolume.findMany({
        where: { year: priorYear, month: priorMonth },
        include: { sku: { select: { name: true } } },
      }),
    ]);

    const regionNameById = new Map(regions.map((r) => [r.id, r.name]));

    const currDealersByRegion = new Map<string, Map<string, number>>();
    const currDealersByRep = new Map<string, Map<string, number>>();
    for (const d of currDealers) {
      addNestedVolume(currDealersByRegion, d.regionId, d.distributor?.name, Number(d.actual));
      addNestedVolume(currDealersByRep, d.repId, d.distributor?.name, Number(d.actual));
    }

    const priorDealersByRegion = new Map<string, Map<string, number>>();
    const priorDealersByRep = new Map<string, Map<string, number>>();
    for (const d of priorDealers) {
      addNestedVolume(priorDealersByRegion, d.regionId, d.distributor?.name, Number(d.actual));
      addNestedVolume(priorDealersByRep, d.repId, d.distributor?.name, Number(d.actual));
    }

    const currSkusByRegion = new Map<string, Map<string, number>>();
    const currSkusByRep = new Map<string, Map<string, number>>();
    for (const s of currSkus) {
      addNestedVolume(currSkusByRegion, s.regionId, s.sku?.name, Number(s.volume));
      addNestedVolume(currSkusByRep, s.repId, s.sku?.name, Number(s.volume));
    }

    const priorSkusByRegion = new Map<string, Map<string, number>>();
    const priorSkusByRep = new Map<string, Map<string, number>>();
    for (const s of priorSkus) {
      addNestedVolume(priorSkusByRegion, s.regionId, s.sku?.name, Number(s.volume));
      addNestedVolume(priorSkusByRep, s.repId, s.sku?.name, Number(s.volume));
    }

    const buildMetrics = (regionId: string | null) => {
      const matchTarget = (t: { regionId: string | null }) =>
        regionId === null || t.regionId === regionId;
      const matchCol = (c: { regionId: string | null }) =>
        regionId === null || c.regionId === regionId;

      const ytd = ytdTargets.filter(matchTarget);
      const cur = ytd.filter((t) => t.month === month);
      const qtd = ytd.filter((t) => t.month >= quarterInfo.startMonth && t.month <= month);
      const prior = priorTargets.filter(matchTarget);

      const ytdCols = ytdCollections.filter(matchCol);
      const curCols = ytdCols.filter((c) => c.month === month);
      const qtdCols = ytdCols.filter(
        (c) => c.month >= quarterInfo.startMonth && c.month <= month
      );
      const priorCols = priorCollections.filter(matchCol);

      const salesTarget = cur.reduce((s, t) => s + Number(t.salesTarget), 0);
      const salesActual = cur.reduce((s, t) => s + Number(t.salesActual), 0);
      const priorActual = prior.reduce((s, t) => s + Number(t.salesActual), 0);
      const qtdTarget = qtd.reduce((s, t) => s + Number(t.salesTarget), 0);
      const qtdActual = qtd.reduce((s, t) => s + Number(t.salesActual), 0);
      const ytdTarget = ytd.reduce((s, t) => s + Number(t.salesTarget), 0);
      const ytdActual = ytd.reduce((s, t) => s + Number(t.salesActual), 0);

      const salesBilledKes =
        curCols.length > 0
          ? curCols.reduce((s, c) => s + Number(c.salesBilled), 0)
          : cur.reduce((s, t) => s + (t.collectionTarget ? Number(t.collectionTarget) : 0), 0);
      const collectionsKes =
        curCols.length > 0
          ? curCols.reduce((s, c) => s + Number(c.collectionsReceived), 0)
          : cur.reduce((s, t) => s + (t.collectionActual ? Number(t.collectionActual) : 0), 0);

      const qtdSalesBilledKes =
        qtdCols.length > 0
          ? qtdCols.reduce((s, c) => s + Number(c.salesBilled), 0)
          : qtd.reduce((s, t) => s + (t.collectionTarget ? Number(t.collectionTarget) : 0), 0);
      const qtdCollectionsKes =
        qtdCols.length > 0
          ? qtdCols.reduce((s, c) => s + Number(c.collectionsReceived), 0)
          : qtd.reduce((s, t) => s + (t.collectionActual ? Number(t.collectionActual) : 0), 0);

      const priorBilledKes =
        priorCols.length > 0
          ? priorCols.reduce((s, c) => s + Number(c.salesBilled), 0)
          : prior.reduce((s, t) => s + (t.collectionTarget ? Number(t.collectionTarget) : 0), 0);
      const priorCollectionsKes =
        priorCols.length > 0
          ? priorCols.reduce((s, c) => s + Number(c.collectionsReceived), 0)
          : prior.reduce((s, t) => s + (t.collectionActual ? Number(t.collectionActual) : 0), 0);

      const collectionRate = salesBilledKes > 0 ? collectionsKes / salesBilledKes : null;
      const qtdCollectionRate =
        qtdSalesBilledKes > 0 ? qtdCollectionsKes / qtdSalesBilledKes : null;
      const priorCollectionRate =
        priorBilledKes > 0 ? priorCollectionsKes / priorBilledKes : null;

      const collectionRateMomPct =
        collectionRate !== null && priorCollectionRate !== null && priorCollectionRate > 0
          ? (collectionRate - priorCollectionRate) / priorCollectionRate
          : null;
      const collectionRateMomPts =
        collectionRate !== null && priorCollectionRate !== null
          ? collectionRate - priorCollectionRate
          : null;

      const repIds = new Set(cur.map((t) => t.repId).filter((id): id is string => Boolean(id)));

      const includeRepPII =
        canSeeAllRepNames || (regionId !== null && actor.regionId === regionId);

      const repMap = new Map<
        string,
        { repName: string; regionName: string | null; priorActual: number; currActual: number }
      >();
      for (const t of prior) {
        if (!t.repId) continue;
        const prev = repMap.get(t.repId) ?? {
          repName: (t as { rep?: { name?: string } | null }).rep?.name ?? "Rep",
          regionName: t.regionId ? regionNameById.get(t.regionId) ?? null : null,
          priorActual: 0,
          currActual: 0,
        };
        prev.priorActual += Number(t.salesActual);
        repMap.set(t.repId, prev);
      }
      for (const t of cur) {
        if (!t.repId) continue;
        const prev = repMap.get(t.repId) ?? {
          repName: (t as { rep?: { name?: string } | null }).rep?.name ?? "Rep",
          regionName: t.regionId ? regionNameById.get(t.regionId) ?? null : null,
          priorActual: 0,
          currActual: 0,
        };
        prev.currActual += Number(t.salesActual);
        repMap.set(t.repId, prev);
      }

      const repDeltas: MomRepDelta[] = Array.from(repMap.entries()).map(([repId, v]) => ({
        repId,
        repName: v.repName,
        priorActual: v.priorActual,
        currActual: v.currActual,
      }));

      const allowedKeys = regionId !== null ? [regionId] : null;
      const driver = analyzeMomDrivers({
        priorActual,
        currActual: salesActual,
        priorDealers: mergeScopedMaps(priorDealersByRegion, allowedKeys),
        currDealers: mergeScopedMaps(currDealersByRegion, allowedKeys),
        priorSkus: mergeScopedMaps(priorSkusByRegion, allowedKeys),
        currSkus: mergeScopedMaps(currSkusByRegion, allowedKeys),
        repDeltas,
        includeRepNames: includeRepPII,
      });

      const momAnomalyReps = includeRepPII
        ? buildAnomalyReps({
            repMap,
            priorDealersByRep,
            currDealersByRep,
            priorSkusByRep,
            currSkusByRep,
          })
        : [];

      return {
        repCount: repIds.size,
        salesTarget,
        salesActual,
        achievementPct: salesTarget > 0 ? salesActual / salesTarget : null,
        priorActual,
        momPct: priorActual > 0 ? (salesActual - priorActual) / priorActual : null,
        isMomAnomaly: driver.isAnomaly,
        momSeverity: driver.severity,
        momReason: driver.reason,
        momAnomalyReps,
        qtdTarget,
        qtdActual,
        qtdAchievementPct: qtdTarget > 0 ? qtdActual / qtdTarget : null,
        ytdTarget,
        ytdActual,
        ytdAchievementPct: ytdTarget > 0 ? ytdActual / ytdTarget : null,
        salesBilledKes,
        collectionsKes,
        collectionRate,
        actionTier: classifyCollectionRate(collectionRate),
        qtdSalesBilledKes,
        qtdCollectionsKes,
        qtdCollectionRate,
        qtdActionTier: classifyCollectionRate(qtdCollectionRate),
        priorCollectionRate,
        collectionRateMomPct,
        collectionRateMomPts,
      };
    };

    const regionRows = regions.map((reg) => ({
      regionId: reg.id,
      regionName: reg.name,
      isUserRegion: req.user!.regionId === reg.id,
      ...buildMetrics(reg.id),
    }));

    return res.json({
      year,
      month,
      quarter: `Q${quarterInfo.quarter}`,
      global: {
        regionName: "Global",
        ...buildMetrics(null),
      },
      regions: regionRows,
    });
  })
);

// Company-wide rep peer comparison leaderboard (available to reps and managers).
reportsRouter.get(
  "/rep-leaderboard",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getFullYear();
    const month = query.month ?? now.getMonth() + 1;
    const quarterInfo = getQuarterInfo(year, month);

    const [currTargets, qtdTargets] = await Promise.all([
      prisma.target.findMany({
        where: { year, month, repId: { not: null } },
        include: {
          rep: { select: { id: true, name: true } },
          region: { select: { id: true, name: true } },
          territory: { select: { id: true, name: true } },
        },
      }),
      prisma.target.findMany({
        where: {
          year,
          month: { gte: quarterInfo.startMonth, lte: month },
          repId: { not: null },
        },
      }),
    ]);

    const qtdByRep = new Map<string, { target: number; actual: number }>();
    for (const t of qtdTargets) {
      if (!t.repId) continue;
      const prev = qtdByRep.get(t.repId) ?? { target: 0, actual: 0 };
      prev.target += Number(t.salesTarget);
      prev.actual += Number(t.salesActual);
      qtdByRep.set(t.repId, prev);
    }

    const unsorted = currTargets
      .filter((t) => Boolean(t.repId))
      .map((t) => {
        const salesTarget = Number(t.salesTarget);
        const salesActual = Number(t.salesActual);
        const achievementPct = salesTarget > 0 ? salesActual / salesTarget : null;
        const qtd = qtdByRep.get(t.repId!) ?? { target: salesTarget, actual: salesActual };
        const colTarget = t.collectionTarget ? Number(t.collectionTarget) : 0;
        const colActual = t.collectionActual ? Number(t.collectionActual) : 0;

        return {
          repId: t.repId!,
          repName: t.rep?.name ?? "Unknown",
          region: t.region?.name ?? "Unassigned",
          territory: t.territory?.name ?? "Unassigned",
          salesTarget,
          salesActual,
          achievementPct,
          qtdTarget: qtd.target,
          qtdActual: qtd.actual,
          qtdAchievementPct: qtd.target > 0 ? qtd.actual / qtd.target : null,
          collectionRate: colTarget > 0 ? colActual / colTarget : null,
          isCurrentUser: t.repId === req.user!.id,
        };
      })
      .sort((a, b) => {
        const achDiff = (b.achievementPct ?? -1) - (a.achievementPct ?? -1);
        if (Math.abs(achDiff) > 1e-6) return achDiff;
        return b.salesActual - a.salesActual;
      });

    const rows = unsorted.map((r, index) => ({
      rank: index + 1,
      ...r,
    }));

    const withTarget = rows.filter((r) => r.achievementPct !== null);
    const avgAchievementPct =
      withTarget.length > 0
        ? withTarget.reduce((s, r) => s + (r.achievementPct ?? 0), 0) / withTarget.length
        : null;
    const topAchievementPct =
      withTarget.length > 0 ? withTarget[0].achievementPct : null;
    const currentUserRank = rows.find((r) => r.isCurrentUser)?.rank ?? null;

    return res.json({
      year,
      month,
      quarter: `Q${quarterInfo.quarter}`,
      summary: {
        totalReps: rows.length,
        avgAchievementPct,
        topAchievementPct,
        currentUserRank,
      },
      rows,
    });
  })
);

// Detailed performance view for a single sales rep (RBAC-enforced).
reportsRouter.get(
  "/rep-detail/:repId",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getFullYear();
    const month = query.month ?? now.getMonth() + 1;
    const quarterInfo = getQuarterInfo(year, month);
    const { repId } = req.params;

    const rep = await prisma.user.findUnique({
      where: { id: repId },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        regionId: true,
        territoryId: true,
        region: { select: { id: true, name: true } },
        territory: { select: { id: true, name: true } },
      },
    });

    if (!rep) {
      throw new HttpError(404, "Sales rep not found");
    }

    const actor = req.user!;
    const allowed =
      actor.role === "csuite" ||
      actor.role === "national_manager" ||
      actor.role === "admin" ||
      (actor.role === "regional_manager" &&
        actor.regionId !== undefined &&
        rep.regionId === actor.regionId) ||
      (actor.role === "rep" && actor.id === rep.id);

    if (!allowed) {
      throw new HttpError(403, "Insufficient permissions to view this sales rep");
    }

    const priorMonth = month === 1 ? 12 : month - 1;
    const priorYear = month === 1 ? year - 1 : year;

    const [
      ytdTargets,
      baselineTargets,
      priorTargets,
      skuVolumes,
      priorSkuVolumes,
      dealerPerfs,
      priorDealerPerfs,
      ytdCollections,
      priorCollections,
      weeklySales,
      recentVisits,
    ] = await Promise.all([
      prisma.target.findMany({
        where: { repId: rep.id, year, month: { lte: month } },
      }),
      prisma.target.findMany({
        where: {
          repId: rep.id,
          year: quarterInfo.baselineYear,
          month: quarterInfo.baselineMonth,
        },
      }),
      prisma.target.findMany({
        where: { repId: rep.id, year: priorYear, month: priorMonth },
      }),
      prisma.skuMonthlyVolume.findMany({
        where: { repId: rep.id, year, month },
        include: { sku: true },
        orderBy: { volume: "desc" },
      }),
      prisma.skuMonthlyVolume.findMany({
        where: { repId: rep.id, year: priorYear, month: priorMonth },
        include: { sku: true },
      }),
      prisma.dealerMonthlyPerformance.findMany({
        where: { repId: rep.id, year, month },
        include: { distributor: true },
        orderBy: { actual: "desc" },
      }),
      prisma.dealerMonthlyPerformance.findMany({
        where: { repId: rep.id, year: priorYear, month: priorMonth },
        include: { distributor: true },
      }),
      prisma.distributorCollectionMonthly.findMany({
        where: { repId: rep.id, year, month: { lte: month } },
        include: { distributor: true },
        orderBy: { salesBilled: "desc" },
      }),
      prisma.distributorCollectionMonthly.findMany({
        where: { repId: rep.id, year: priorYear, month: priorMonth },
      }),
      prisma.weeklySales.findMany({
        where: { repId: rep.id, year, month },
        orderBy: { week: "asc" },
      }),
      prisma.visit.findMany({
        where: { repId: rep.id },
        orderBy: { visitDatetime: "desc" },
        take: 15,
        include: { outlet: { select: { id: true, name: true } }, deliveries: true },
      }),
    ]);

    const mtdTargets = ytdTargets.filter((t) => t.month === month);
    const qtdTargets = ytdTargets.filter(
      (t) => t.month >= quarterInfo.startMonth && t.month <= month
    );
    const collections = ytdCollections.filter((c) => c.month === month);
    const qtdCols = ytdCollections.filter(
      (c) => c.month >= quarterInfo.startMonth && c.month <= month
    );

    const mtd = aggregateTargets(mtdTargets);
    const qtd = aggregateTargets(qtdTargets);
    const ytd = aggregateTargets(ytdTargets);
    const baseline = aggregateTargets(baselineTargets);
    const prior = aggregateTargets(priorTargets);

    if (collections.length > 0) {
      const billed = collections.reduce((s, c) => s + Number(c.salesBilled), 0);
      const collected = collections.reduce((s, c) => s + Number(c.collectionsReceived), 0);
      mtd.collectionTarget = billed > 0 ? billed : null;
      mtd.collectionActual = collected;
      mtd.collectionRate = billed > 0 ? collected / billed : null;
    }

    if (qtdCols.length > 0) {
      const billed = qtdCols.reduce((s, c) => s + Number(c.salesBilled), 0);
      const collected = qtdCols.reduce((s, c) => s + Number(c.collectionsReceived), 0);
      qtd.collectionTarget = billed > 0 ? billed : null;
      qtd.collectionActual = collected;
      qtd.collectionRate = billed > 0 ? collected / billed : null;
    }

    let priorCollectionRate = prior.collectionRate;
    if (priorCollections.length > 0) {
      const pBilled = priorCollections.reduce((s, c) => s + Number(c.salesBilled), 0);
      const pCollected = priorCollections.reduce((s, c) => s + Number(c.collectionsReceived), 0);
      priorCollectionRate = pBilled > 0 ? pCollected / pBilled : null;
    }

    const salesMomPct =
      prior.salesActual > 0 ? (mtd.salesActual - prior.salesActual) / prior.salesActual : null;

    const currDealerMap = new Map<string, number>();
    for (const d of dealerPerfs) {
      const name = d.distributor?.name;
      if (name) currDealerMap.set(name, (currDealerMap.get(name) ?? 0) + Number(d.actual));
    }
    const priorDealerMap = new Map<string, number>();
    for (const d of priorDealerPerfs) {
      const name = d.distributor?.name;
      if (name) priorDealerMap.set(name, (priorDealerMap.get(name) ?? 0) + Number(d.actual));
    }
    const currSkuMap = new Map<string, number>();
    for (const s of skuVolumes) {
      const name = s.sku?.name;
      if (name) currSkuMap.set(name, (currSkuMap.get(name) ?? 0) + Number(s.volume));
    }
    const priorSkuMap = new Map<string, number>();
    for (const s of priorSkuVolumes) {
      const name = s.sku?.name;
      if (name) priorSkuMap.set(name, (priorSkuMap.get(name) ?? 0) + Number(s.volume));
    }
    const salesMomDriver = analyzeMomDrivers({
      priorActual: prior.salesActual,
      currActual: mtd.salesActual,
      priorDealers: priorDealerMap,
      currDealers: currDealerMap,
      priorSkus: priorSkuMap,
      currSkus: currSkuMap,
      includeRepNames: false,
    });
    const collectionRateMomPct =
      mtd.collectionRate !== null && priorCollectionRate !== null && priorCollectionRate > 0
        ? (mtd.collectionRate - priorCollectionRate) / priorCollectionRate
        : null;
    const collectionRateMomPts =
      mtd.collectionRate !== null && priorCollectionRate !== null
        ? mtd.collectionRate - priorCollectionRate
        : null;

    const collectionByDistributor = new Map(
      collections.map((c) => [
        c.distributorId,
        {
          salesBilled: Number(c.salesBilled),
          collectionsReceived: Number(c.collectionsReceived),
        },
      ])
    );

    const seenDistIds = new Set<string>();
    const distributors = dealerPerfs.map((d) => {
      seenDistIds.add(d.distributorId);
      const target = Number(d.target);
      const actual = Number(d.actual);
      const col = collectionByDistributor.get(d.distributorId);
      const salesBilledKes = col?.salesBilled ?? 0;
      const collectionsKes = col?.collectionsReceived ?? 0;

      return {
        distributorId: d.distributorId,
        distributorName: d.distributor.name,
        targetCases: target,
        actualCases: actual,
        achievementPct: target > 0 ? actual / target : null,
        salesBilledKes,
        collectionsKes,
        collectionRate: salesBilledKes > 0 ? collectionsKes / salesBilledKes : null,
      };
    });

    for (const c of collections) {
      if (seenDistIds.has(c.distributorId)) continue;
      const salesBilledKes = Number(c.salesBilled);
      const collectionsKes = Number(c.collectionsReceived);
      distributors.push({
        distributorId: c.distributorId,
        distributorName: c.distributor.name,
        targetCases: 0,
        actualCases: 0,
        achievementPct: null,
        salesBilledKes,
        collectionsKes,
        collectionRate: salesBilledKes > 0 ? collectionsKes / salesBilledKes : null,
      });
    }

    const windowMonths: Array<{ year: number; month: number }> = [];
    for (let offset = -2; offset <= 0; offset++) {
      const total = year * 12 + (month - 1) + offset;
      windowMonths.push({
        year: Math.floor(total / 12),
        month: (total % 12) + 1,
      });
    }
    const distIds = distributors.map((d) => d.distributorId);
    const windowPerfRows =
      distIds.length > 0
        ? await prisma.dealerMonthlyPerformance.findMany({
            where: { distributorId: { in: distIds }, OR: windowMonths },
            select: { distributorId: true, year: true, month: true, actual: true },
          })
        : [];
    const activeMonthsByDist = new Map<string, Set<string>>();
    for (const wp of windowPerfRows) {
      if (Number(wp.actual) <= 0) continue;
      let set = activeMonthsByDist.get(wp.distributorId);
      if (!set) {
        set = new Set<string>();
        activeMonthsByDist.set(wp.distributorId, set);
      }
      set.add(`${wp.year}-${wp.month}`);
    }
    const enrichedDistributors = distributors.map((d) => {
      const activeMonthsCount = activeMonthsByDist.get(d.distributorId)?.size ?? 0;
      return {
        ...d,
        activeMonthsCount,
        activityStatus: classifyDistributorActivity(activeMonthsCount, 2),
      };
    });

    return res.json({
      year,
      month,
      quarter: `Q${quarterInfo.quarter}`,
      rep: {
        id: rep.id,
        name: rep.name,
        phone: rep.phone,
        region: rep.region?.name ?? null,
        territory: rep.territory?.name ?? null,
      },
      summary: {
        baselinePeriod: {
          year: quarterInfo.baselineYear,
          month: quarterInfo.baselineMonth,
          salesActual: baseline.salesActual,
        },
        mtd,
        qtd,
        ytd,
        priorMonth: {
          year: priorYear,
          month: priorMonth,
          salesActual: prior.salesActual,
          collectionRate: priorCollectionRate,
        },
        salesMomPct,
        isSalesMomAnomaly: salesMomDriver.isAnomaly,
        salesMomSeverity: salesMomDriver.severity,
        salesMomReason: salesMomDriver.reason,
        collectionRateMomPct,
        collectionRateMomPts,
        collectionActionTier: classifyCollectionRate(mtd.collectionRate),
        qtdCollectionActionTier: classifyCollectionRate(qtd.collectionRate),
      },
      skus: skuVolumes.map((s) => ({
        skuId: s.skuId,
        skuName: s.sku.name,
        skuCode: s.sku.code,
        uom: s.sku.uom,
        volume: Number(s.volume),
      })),
      distributors: enrichedDistributors,
      weeklySales: weeklySales.map((w) => ({
        week: w.week,
        sales: Number(w.sales),
      })),
      recentVisits,
    });
  })
);

// Detailed distributor performance, MoM trends, and collection rate trend (RBAC-scoped).
reportsRouter.get(
  "/distributor-detail/:distributorId",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = volumeTrendsQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getFullYear();
    const month = query.month ?? now.getMonth() + 1;
    const quarterInfo = getQuarterInfo(year, month);
    const priorMonth = month === 1 ? 12 : month - 1;
    const priorYear = month === 1 ? year - 1 : year;

    const outlet = await prisma.outlet.findUnique({
      where: { id: req.params.distributorId },
      include: {
        territory: { include: { region: true } },
        assignedRep: { select: { id: true, name: true } },
      },
    });

    if (!outlet) {
      throw new HttpError(404, "Distributor not found");
    }

    const actor = req.user!;
    let allowed =
      actor.role === "csuite" ||
      actor.role === "national_manager" ||
      actor.role === "admin" ||
      (actor.role === "regional_manager" &&
        actor.regionId !== undefined &&
        outlet.territory.regionId === actor.regionId);

    if (!allowed && actor.role === "rep") {
      if (outlet.assignedRepId === actor.id) {
        allowed = true;
      } else {
        const [dpCount, colCount] = await Promise.all([
          prisma.dealerMonthlyPerformance.count({
            where: { distributorId: outlet.id, repId: actor.id },
          }),
          prisma.distributorCollectionMonthly.count({
            where: { distributorId: outlet.id, repId: actor.id },
          }),
        ]);
        allowed = dpCount > 0 || colCount > 0;
      }
    }

    if (!allowed) {
      throw new HttpError(403, "Insufficient permissions to view this distributor");
    }

    const [dealerPerfs, colPerfs] = await Promise.all([
      prisma.dealerMonthlyPerformance.findMany({
        where: {
          distributorId: outlet.id,
          OR: [{ year: { lt: year } }, { year, month: { lte: month } }],
        },
        include: {
          rep: { select: { id: true, name: true } },
          territory: { select: { name: true } },
        },
        orderBy: [{ year: "asc" }, { month: "asc" }],
      }),
      prisma.distributorCollectionMonthly.findMany({
        where: {
          distributorId: outlet.id,
          OR: [{ year: { lt: year } }, { year, month: { lte: month } }],
        },
        include: {
          rep: { select: { id: true, name: true } },
          territory: { select: { name: true } },
        },
        orderBy: [{ year: "asc" }, { month: "asc" }],
      }),
    ]);

    const monthlyMap = new Map<
      string,
      {
        year: number;
        month: number;
        salesTarget: number;
        salesActual: number;
        salesBilledKes: number;
        collectionsKes: number;
      }
    >();

    const ensurePeriod = (y: number, m: number) => {
      const k = `${y}-${String(m).padStart(2, "0")}`;
      let item = monthlyMap.get(k);
      if (!item) {
        item = {
          year: y,
          month: m,
          salesTarget: 0,
          salesActual: 0,
          salesBilledKes: 0,
          collectionsKes: 0,
        };
        monthlyMap.set(k, item);
      }
      return item;
    };

    for (const d of dealerPerfs) {
      const item = ensurePeriod(d.year, d.month);
      item.salesTarget += Number(d.target);
      item.salesActual += Number(d.actual);
    }

    for (const c of colPerfs) {
      const item = ensurePeriod(c.year, c.month);
      item.salesBilledKes += Number(c.salesBilled);
      item.collectionsKes += Number(c.collectionsReceived);
    }

    const buildRollup = (
      items: Array<{
        salesTarget: number;
        salesActual: number;
        salesBilledKes: number;
        collectionsKes: number;
      }>
    ) => {
      const salesTarget = items.reduce((s, r) => s + r.salesTarget, 0);
      const salesActual = items.reduce((s, r) => s + r.salesActual, 0);
      const salesBilled = items.reduce((s, r) => s + r.salesBilledKes, 0);
      const collections = items.reduce((s, r) => s + r.collectionsKes, 0);
      return {
        salesTarget,
        salesActual,
        achievementPct: salesTarget > 0 ? salesActual / salesTarget : null,
        collectionTarget: salesBilled > 0 ? salesBilled : null,
        collectionActual: collections,
        collectionRate: salesBilled > 0 ? collections / salesBilled : null,
      };
    };

    const ytdRows = Array.from(monthlyMap.values()).filter(
      (r) => r.year === year && r.month <= month
    );
    const mtdRows = ytdRows.filter((r) => r.month === month);
    const qtdRows = ytdRows.filter(
      (r) => r.month >= quarterInfo.startMonth && r.month <= month
    );
    const baselineRows = Array.from(monthlyMap.values()).filter(
      (r) => r.year === quarterInfo.baselineYear && r.month === quarterInfo.baselineMonth
    );
    const priorRows = Array.from(monthlyMap.values()).filter(
      (r) => r.year === priorYear && r.month === priorMonth
    );

    const mtd = buildRollup(mtdRows);
    const qtd = buildRollup(qtdRows);
    const ytd = buildRollup(ytdRows);
    const baseline = buildRollup(baselineRows);
    const prior = buildRollup(priorRows);

    const salesMomPct =
      prior.salesActual > 0 ? (mtd.salesActual - prior.salesActual) / prior.salesActual : null;
    const collectionRateMomPct =
      mtd.collectionRate !== null && prior.collectionRate !== null && prior.collectionRate > 0
        ? (mtd.collectionRate - prior.collectionRate) / prior.collectionRate
        : null;
    const collectionRateMomPts =
      mtd.collectionRate !== null && prior.collectionRate !== null
        ? mtd.collectionRate - prior.collectionRate
        : null;
    const salesMomDriver = analyzeMomDrivers({
      priorActual: prior.salesActual,
      currActual: mtd.salesActual,
      includeRepNames: false,
    });

    // Rolling 3-month activity status
    const windowSet = new Set<string>();
    for (let offset = -2; offset <= 0; offset++) {
      const total = year * 12 + (month - 1) + offset;
      const wy = Math.floor(total / 12);
      const wm = (total % 12) + 1;
      windowSet.add(`${wy}-${String(wm).padStart(2, "0")}`);
    }
    let activeMonthsCount = 0;
    for (const [k, v] of monthlyMap.entries()) {
      if (windowSet.has(k) && v.salesActual > 0) {
        activeMonthsCount += 1;
      }
    }
    const activityStatus = classifyDistributorActivity(activeMonthsCount, 2);

    const sorted = Array.from(monthlyMap.values()).sort(
      (a, b) => a.year - b.year || a.month - b.month
    );
    const startIdx = Math.max(0, sorted.length - query.months);
    const sliced = sorted.slice(startIdx);

    const volumeTrends = sliced.map((pt, idx) => {
      const prev = startIdx + idx > 0 ? sorted[startIdx + idx - 1] : null;
      const momPct =
        prev && prev.salesActual > 0 ? (pt.salesActual - prev.salesActual) / prev.salesActual : null;
      const shortMonth = MONTH_NAMES[pt.month]?.slice(0, 3) ?? String(pt.month);
      return {
        year: pt.year,
        month: pt.month,
        label: `${shortMonth} ${pt.year}`,
        actual: pt.salesActual,
        target: pt.salesTarget,
        momPct,
      };
    });

    const collectionTrends = sliced.map((pt) => {
      const shortMonth = MONTH_NAMES[pt.month]?.slice(0, 3) ?? String(pt.month);
      const rate =
        pt.salesBilledKes > 0 ? pt.collectionsKes / pt.salesBilledKes : null;
      return {
        year: pt.year,
        month: pt.month,
        label: `${shortMonth} ${pt.year}`,
        salesBilledKes: pt.salesBilledKes,
        collectionsKes: pt.collectionsKes,
        collectionRate: rate,
        collectionRatePct: rate !== null ? Number((rate * 100).toFixed(1)) : null,
      };
    });

    const repHistMap = new Map<
      string,
      {
        repId: string | null;
        repName: string;
        territoryName: string;
        firstPeriod: string;
        latestPeriod: string;
        totalCases: number;
        totalCollectionsKes: number;
      }
    >();

    const touchRepHist = (
      repId: string | null,
      repName: string | null | undefined,
      territoryName: string | null | undefined,
      y: number,
      m: number,
      cases: number,
      colKes: number
    ) => {
      if (!repName) return;
      const periodKey = `${y}-${String(m).padStart(2, "0")}`;
      const key = `${repId ?? repName}`;
      const prev = repHistMap.get(key);
      if (prev) {
        if (periodKey < prev.firstPeriod) prev.firstPeriod = periodKey;
        if (periodKey > prev.latestPeriod) {
          prev.latestPeriod = periodKey;
          if (territoryName) prev.territoryName = territoryName;
        }
        prev.totalCases += cases;
        prev.totalCollectionsKes += colKes;
      } else {
        repHistMap.set(key, {
          repId,
          repName,
          territoryName: territoryName ?? "Unassigned",
          firstPeriod: periodKey,
          latestPeriod: periodKey,
          totalCases: cases,
          totalCollectionsKes: colKes,
        });
      }
    };

    for (const d of dealerPerfs) {
      touchRepHist(
        d.repId,
        d.rep?.name,
        d.territory?.name,
        d.year,
        d.month,
        Number(d.actual),
        0
      );
    }
    for (const c of colPerfs) {
      touchRepHist(
        c.repId,
        c.rep?.name,
        c.territory?.name,
        c.year,
        c.month,
        0,
        Number(c.collectionsReceived)
      );
    }

    const repHistory = Array.from(repHistMap.values()).sort((a, b) =>
      b.latestPeriod.localeCompare(a.latestPeriod)
    );

    return res.json({
      year,
      month,
      quarter: `Q${quarterInfo.quarter}`,
      distributor: {
        id: outlet.id,
        name: outlet.name,
        outletType: outlet.outletType,
        region: outlet.territory.region.name,
        territory: outlet.territory.name,
        assignedRepName: outlet.assignedRep?.name ?? null,
        activeMonthsCount,
        activityStatus,
      },
      summary: {
        baselinePeriod: {
          year: quarterInfo.baselineYear,
          month: quarterInfo.baselineMonth,
          salesActual: baseline.salesActual,
        },
        mtd,
        qtd,
        ytd,
        priorMonth: {
          year: priorYear,
          month: priorMonth,
          salesActual: prior.salesActual,
          collectionRate: prior.collectionRate,
        },
        salesMomPct,
        isSalesMomAnomaly: salesMomDriver.isAnomaly,
        salesMomSeverity: salesMomDriver.severity,
        salesMomReason: salesMomDriver.reason,
        collectionRateMomPct,
        collectionRateMomPts,
        collectionActionTier: classifyCollectionRate(mtd.collectionRate),
        qtdCollectionActionTier: classifyCollectionRate(qtd.collectionRate),
      },
      volumeTrends,
      collectionTrends,
      repHistory,
    });
  })
);

// Rolling 3-month distributor/outlet activity & churn rollup.
reportsRouter.get(
  "/churn",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = churnQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getFullYear();
    const month = query.month ?? now.getMonth() + 1;

    const windowEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    const windowStart = new Date(Date.UTC(year, month - 3, 1, 0, 0, 0, 0));

    // Build list of (year, month) pairs in the 3-month rolling window.
    const windowMonths: Array<{ year: number; month: number }> = [];
    for (let offset = -2; offset <= 0; offset++) {
      const total = year * 12 + (month - 1) + offset;
      windowMonths.push({
        year: Math.floor(total / 12),
        month: (total % 12) + 1,
      });
    }

    let outletScope = buildOutletScopeWhere(req.user!);
    if (
      (req.user!.role === "csuite" ||
        req.user!.role === "national_manager" ||
        req.user!.role === "admin") &&
      (query.regionId || query.region)
    ) {
      const resolved = await resolveRegionFilter(query.regionId, query.region);
      if (resolved.id) {
        outletScope = { territory: { regionId: resolved.id } };
      }
    }
    const outlets = await prisma.outlet.findMany({
      where: {
        ...outletScope,
        status: "active",
        OR: [
          {
            dealerMonthlyPerformances: {
              some: {
                OR: [{ year: { lt: year } }, { year, month: { lte: month } }],
              },
            },
          },
          { deliveries: { some: { deliveryDatetime: { lte: windowEnd } } } },
          { collections: { some: { collectionDatetime: { lte: windowEnd } } } },
        ],
      },
      include: {
        territory: { include: { region: true } },
        dealerMonthlyPerformances: {
          where: { OR: windowMonths },
          select: { year: true, month: true, target: true, actual: true },
        },
        distributorMonthlySummary: {
          where: { year, month },
          select: { salesBilled: true, collectionsReceived: true },
        },
        deliveries: {
          where: { deliveryDatetime: { gte: windowStart, lte: windowEnd } },
          select: { deliveryDatetime: true },
        },
        collections: {
          where: { collectionDatetime: { gte: windowStart, lte: windowEnd } },
          select: { collectionDatetime: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const rows = outlets.map((o) => {
      const activeMonths = new Set<string>();
      let targetCases = 0;
      let actualCases = 0;
      for (const dp of o.dealerMonthlyPerformances) {
        if (Number(dp.actual) > 0) {
          activeMonths.add(`${dp.year}-${dp.month}`);
        }
        if (dp.year === year && dp.month === month) {
          targetCases += Number(dp.target);
          actualCases += Number(dp.actual);
        }
      }
      for (const d of o.deliveries) {
        const dt = d.deliveryDatetime;
        activeMonths.add(`${dt.getUTCFullYear()}-${dt.getUTCMonth() + 1}`);
      }
      for (const c of o.collections) {
        const dt = c.collectionDatetime;
        activeMonths.add(`${dt.getUTCFullYear()}-${dt.getUTCMonth() + 1}`);
      }

      const achievementPct = targetCases > 0 ? actualCases / targetCases : null;
      let salesBilledKes = 0;
      let collectionsKes = 0;
      for (const dc of o.distributorMonthlySummary ?? []) {
        salesBilledKes += Number(dc.salesBilled);
        collectionsKes += Number(dc.collectionsReceived);
      }
      const collectionRate = salesBilledKes > 0 ? collectionsKes / salesBilledKes : null;

      const activeMonthsCount = activeMonths.size;
      const activityStatus = classifyDistributorActivity(
        activeMonthsCount,
        query.activeThreshold
      );

      return {
        outletId: o.id,
        outletName: o.name,
        outletType: o.outletType,
        region: o.territory.region.name,
        territory: o.territory.name,
        targetCases,
        actualCases,
        achievementPct,
        salesBilledKes,
        collectionsKes,
        collectionRate,
        activeMonthsCount,
        deliveryCount:
          o.deliveries.length +
          o.dealerMonthlyPerformances.filter((dp) => Number(dp.actual) > 0).length,
        collectionCount: o.collections.length,
        activityStatus,
      };
    });

    return res.json({
      year,
      month,
      windowStart: windowStart.toISOString(),
      windowEnd: windowEnd.toISOString(),
      activeThreshold: query.activeThreshold,
      rows,
    });
  })
);

// SKU-level sell-through aggregated from SkuMonthlyVolume + DeliverySKU.
reportsRouter.get(
  "/sku-sellthrough",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const { year, month, start, end } = getMonthBounds(query.year, query.month);
    const { role, id, regionId } = req.user!;

    const canFilterRegion =
      role === "national_manager" || role === "csuite" || role === "admin";
    const resolvedRegion =
      canFilterRegion && (query.regionId || query.region)
        ? await resolveRegionFilter(query.regionId, query.region)
        : { id: null, name: null };

    const monthlyScope: Prisma.SkuMonthlyVolumeWhereInput =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { regionId: regionId ?? "__none__" }
        : canFilterRegion
        ? resolvedRegion.id
          ? { regionId: resolvedRegion.id }
          : {}
        : { repId: id };

    const monthlyVolumes = await prisma.skuMonthlyVolume.findMany({
      where: { ...monthlyScope, year, month },
      include: { sku: true },
    });

    const grouped = new Map<
      string,
      {
        skuId: string;
        skuName: string;
        skuCode: string | null;
        uom: string;
        totalBoxes: number;
        totalValue: number;
        deliveryCount: number;
      }
    >();

    for (const mv of monthlyVolumes) {
      const vol = Number(mv.volume);
      const val = Number((vol * Number(mv.sku.unitPrice)).toFixed(2));
      const existing = grouped.get(mv.skuId);
      if (existing) {
        existing.totalBoxes += vol;
        existing.totalValue += val;
        if (vol > 0) existing.deliveryCount += 1;
      } else {
        grouped.set(mv.skuId, {
          skuId: mv.skuId,
          skuName: mv.sku.name,
          skuCode: mv.sku.code,
          uom: mv.sku.uom,
          totalBoxes: vol,
          totalValue: val,
          deliveryCount: vol > 0 ? 1 : 0,
        });
      }
    }

    if (monthlyVolumes.length === 0) {
      const scopeWhere: Prisma.DeliverySKUWhereInput =
        role === "rep"
          ? { repId: id }
          : role === "regional_manager"
          ? { outlet: { territory: { regionId: regionId ?? "__none__" } } }
          : canFilterRegion
          ? resolvedRegion.id
            ? { outlet: { territory: { regionId: resolvedRegion.id } } }
            : {}
          : { repId: id };

      const deliveries = await prisma.deliverySKU.findMany({
        where: {
          ...scopeWhere,
          deliveryDatetime: { gte: start, lte: end },
        },
        include: { sku: true },
      });

      for (const d of deliveries) {
        const existing = grouped.get(d.skuId);
        const boxes = Number(d.boxesDelivered);
        const val = Number(d.lineTotal);
        if (existing) {
          existing.totalBoxes += boxes;
          existing.totalValue += val;
          existing.deliveryCount += 1;
        } else {
          grouped.set(d.skuId, {
            skuId: d.skuId,
            skuName: d.sku.name,
            skuCode: d.sku.code,
            uom: d.sku.uom,
            totalBoxes: boxes,
            totalValue: val,
            deliveryCount: 1,
          });
        }
      }
    }

    const rows = Array.from(grouped.values()).sort(
      (a, b) => b.totalBoxes - a.totalBoxes || b.totalValue - a.totalValue
    );
    return res.json({ year, month, rows });
  })
);

// Month-on-month volume trends (like PPTX Slide 4) — role & selection scoped.
reportsRouter.get(
  "/volume-trends",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = volumeTrendsQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getUTCFullYear();
    const month = query.month ?? now.getUTCMonth() + 1;
    const actor = req.user!;

    let scopeWhere: { repId?: string; regionId?: string } = {};
    let scopeLabel = "Global";

    if (actor.role === "rep") {
      scopeWhere = { repId: actor.id };
      scopeLabel = "My Territory";
    } else if (query.repId) {
      const rep = await prisma.user.findUnique({
        where: { id: query.repId },
        select: { id: true, name: true, regionId: true },
      });
      if (!rep) {
        throw new HttpError(404, "Sales rep not found");
      }
      if (actor.role === "regional_manager" && rep.regionId !== actor.regionId) {
        throw new HttpError(403, "Insufficient permissions to view this sales rep");
      }
      scopeWhere = { repId: rep.id };
      scopeLabel = rep.name;
    } else if (query.regionId || query.region) {
      const resolved = await resolveRegionFilter(query.regionId, query.region);
      scopeWhere = { regionId: resolved.id ?? "__none__" };
      scopeLabel = resolved.name ?? "Region";
    } else if (actor.role === "regional_manager") {
      const resolved = await resolveRegionFilter(actor.regionId ?? undefined);
      scopeWhere = { regionId: actor.regionId ?? "__none__" };
      scopeLabel = resolved.name ?? "My Region";
    }

    const periodFilter = {
      ...scopeWhere,
      OR: [{ year: { lt: year } }, { year, month: { lte: month } }],
    };

    const [targets, collections] = await Promise.all([
      prisma.target.findMany({
        where: periodFilter,
        select: {
          year: true,
          month: true,
          salesActual: true,
          salesTarget: true,
          collectionTarget: true,
          collectionActual: true,
        },
        orderBy: [{ year: "asc" }, { month: "asc" }],
      }),
      prisma.distributorCollectionMonthly.findMany({
        where: periodFilter,
        select: {
          year: true,
          month: true,
          salesBilled: true,
          collectionsReceived: true,
        },
        orderBy: [{ year: "asc" }, { month: "asc" }],
      }),
    ]);

    const monthlyMap = new Map<
      string,
      {
        year: number;
        month: number;
        actual: number;
        target: number;
        colBilledFromTarget: number;
        colRecvFromTarget: number;
        colBilledFromDist: number;
        colRecvFromDist: number;
        hasDistCols: boolean;
      }
    >();

    const getOrCreateBucket = (y: number, m: number) => {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      let entry = monthlyMap.get(key);
      if (!entry) {
        entry = {
          year: y,
          month: m,
          actual: 0,
          target: 0,
          colBilledFromTarget: 0,
          colRecvFromTarget: 0,
          colBilledFromDist: 0,
          colRecvFromDist: 0,
          hasDistCols: false,
        };
        monthlyMap.set(key, entry);
      }
      return entry;
    };

    for (const t of targets) {
      const existing = getOrCreateBucket(t.year, t.month);
      existing.actual += Number(t.salesActual);
      existing.target += Number(t.salesTarget);
      existing.colBilledFromTarget += Number(t.collectionTarget);
      existing.colRecvFromTarget += Number(t.collectionActual);
    }

    for (const c of collections) {
      const existing = getOrCreateBucket(c.year, c.month);
      existing.colBilledFromDist += Number(c.salesBilled);
      existing.colRecvFromDist += Number(c.collectionsReceived);
      existing.hasDistCols = true;
    }

    const sorted = Array.from(monthlyMap.values()).sort(
      (a, b) => a.year - b.year || a.month - b.month
    );
    const startIdx = Math.max(0, sorted.length - query.months);
    const windowSlice = sorted.slice(startIdx);

    const points = windowSlice.map((pt, idx) => {
      const prev = startIdx + idx > 0 ? sorted[startIdx + idx - 1] : null;
      const momPct =
        prev && prev.actual > 0 ? (pt.actual - prev.actual) / prev.actual : null;
      const shortMonth = MONTH_NAMES[pt.month]?.slice(0, 3) ?? String(pt.month);
      return {
        year: pt.year,
        month: pt.month,
        label: `${shortMonth} ${pt.year}`,
        actual: pt.actual,
        target: pt.target,
        momPct,
      };
    });

    const collectionPoints = windowSlice.map((pt) => {
      const salesBilledKes = pt.hasDistCols
        ? pt.colBilledFromDist
        : pt.colBilledFromTarget;
      const collectionsKes = pt.hasDistCols
        ? pt.colRecvFromDist
        : pt.colRecvFromTarget;
      const collectionRate =
        salesBilledKes > 0 ? collectionsKes / salesBilledKes : null;
      const shortMonth = MONTH_NAMES[pt.month]?.slice(0, 3) ?? String(pt.month);
      return {
        year: pt.year,
        month: pt.month,
        label: `${shortMonth} ${pt.year}`,
        salesBilledKes,
        collectionsKes,
        collectionRate,
        collectionRatePct:
          collectionRate !== null
            ? Number((collectionRate * 100).toFixed(1))
            : null,
      };
    });

    return res.json({
      year,
      month,
      scopeLabel,
      points,
      collectionPoints,
    });
  })
);

// Competitor intelligence & Share-of-Shelf rollup for the selected month.
reportsRouter.get(
  "/competitor-intel",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const { year, month, start, end } = getMonthBounds(query.year, query.month);
    const { role, id, regionId } = req.user!;

    const visitScope: Prisma.VisitWhereInput =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { outlet: { territory: { regionId: regionId ?? "__none__" } } }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { repId: id };

    const visits = await prisma.visit.findMany({
      where: {
        ...visitScope,
        visitDatetime: { gte: start, lte: end },
      },
      include: {
        outlet: { include: { territory: { include: { region: true } } } },
        competitorObs: true,
        shareOfShelf: true,
      },
      orderBy: { visitDatetime: "desc" },
    });

    let totalOurFacings = 0;
    let totalFacings = 0;
    let sosVisitCount = 0;

    const brandMap = new Map<
      string,
      {
        competitorBrand: string;
        observationCount: number;
        totalFacings: number;
        priceSum: number;
        priceCount: number;
        latestPromoNote: string | null;
      }
    >();

    const recentObservations: Array<{
      visitId: string;
      visitDatetime: string;
      outletName: string;
      region: string;
      territory: string;
      competitorBrand: string;
      competitorSku: string | null;
      shelfFacings: number;
      priceObserved: number | null;
      promoNotes: string | null;
    }> = [];

    for (const v of visits) {
      if (v.shareOfShelf && v.shareOfShelf.totalFacings > 0) {
        totalOurFacings += v.shareOfShelf.ourFacings;
        totalFacings += v.shareOfShelf.totalFacings;
        sosVisitCount += 1;
      }

      for (const obs of v.competitorObs) {
        const price = obs.priceObserved !== null ? Number(obs.priceObserved) : null;
        const entry = brandMap.get(obs.competitorBrand);
        if (entry) {
          entry.observationCount += 1;
          entry.totalFacings += obs.shelfFacings;
          if (price !== null) {
            entry.priceSum += price;
            entry.priceCount += 1;
          }
          if (!entry.latestPromoNote && obs.promoNotes) {
            entry.latestPromoNote = obs.promoNotes;
          }
        } else {
          brandMap.set(obs.competitorBrand, {
            competitorBrand: obs.competitorBrand,
            observationCount: 1,
            totalFacings: obs.shelfFacings,
            priceSum: price ?? 0,
            priceCount: price !== null ? 1 : 0,
            latestPromoNote: obs.promoNotes,
          });
        }

        if (recentObservations.length < 20) {
          recentObservations.push({
            visitId: v.id,
            visitDatetime: v.visitDatetime.toISOString(),
            outletName: v.outlet.name,
            region: v.outlet.territory.region.name,
            territory: v.outlet.territory.name,
            competitorBrand: obs.competitorBrand,
            competitorSku: obs.competitorSku,
            shelfFacings: obs.shelfFacings,
            priceObserved: price,
            promoNotes: obs.promoNotes,
          });
        }
      }
    }

    const competitors = Array.from(brandMap.values())
      .map((c) => ({
        competitorBrand: c.competitorBrand,
        observationCount: c.observationCount,
        totalFacings: c.totalFacings,
        avgPriceObserved:
          c.priceCount > 0 ? Number((c.priceSum / c.priceCount).toFixed(2)) : null,
        latestPromoNote: c.latestPromoNote,
      }))
      .sort((a, b) => b.totalFacings - a.totalFacings);

    return res.json({
      year,
      month,
      shareOfShelf: {
        totalOurFacings,
        totalFacings,
        avgSharePct: totalFacings > 0 ? totalOurFacings / totalFacings : null,
        visitCount: sosVisitCount,
      },
      competitors,
      recentObservations,
    });
  })
);

// Outlet visit coverage & frequency compliance for the selected month.
reportsRouter.get(
  "/coverage",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const { year, month, start, end } = getMonthBounds(query.year, query.month);
    const outletScope = buildOutletScopeWhere(req.user!);

    const outlets = await prisma.outlet.findMany({
      where: {
        ...outletScope,
        status: "active",
      },
      include: {
        assignedRep: { select: { id: true, name: true } },
        territory: { include: { region: true } },
        visits: {
          orderBy: { visitDatetime: "desc" },
          select: { id: true, visitDatetime: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const nowMs = Date.now();
    let visitedInPeriod = 0;
    let overdueOutlets = 0;

    const rows = outlets.map((o) => {
      const visitsInPeriod = o.visits.filter(
        (v) => v.visitDatetime >= start && v.visitDatetime <= end
      ).length;
      if (visitsInPeriod > 0) visitedInPeriod += 1;

      const latest = o.visits[0]?.visitDatetime ?? null;
      const daysSinceLastVisit = latest
        ? Math.max(0, Math.floor((nowMs - latest.getTime()) / (1000 * 60 * 60 * 24)))
        : null;
      const overdue = daysSinceLastVisit === null || daysSinceLastVisit > 14;
      if (overdue) overdueOutlets += 1;

      return {
        outletId: o.id,
        outletName: o.name,
        outletType: o.outletType,
        region: o.territory.region.name,
        territory: o.territory.name,
        assignedRepName: o.assignedRep?.name ?? null,
        visitsInPeriod,
        lastVisitAt: latest ? latest.toISOString() : null,
        daysSinceLastVisit,
        overdue,
      };
    });

    const totalOutlets = outlets.length;
    return res.json({
      year,
      month,
      summary: {
        totalOutlets,
        visitedInPeriod,
        coveragePct: totalOutlets > 0 ? visitedInPeriod / totalOutlets : null,
        overdueOutlets,
      },
      rows,
    });
  })
);

// Generates or serves Sales_Report_<Month>_<Year>.xlsx or Sales_Presentation_<Month>_<Year>.pptx
// by running the configured Python reporting script.
reportsRouter.get(
  "/export/:format",
  requireRole("csuite", "national_manager", "regional_manager", "admin"),
  asyncHandler(async (req, res) => {
    const format = req.params.format.toLowerCase();
    if (format !== "xlsx" && format !== "pptx") {
      throw new HttpError(400, "Export format must be xlsx or pptx");
    }

    const query = exportQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getUTCFullYear();
    const month = query.month ?? now.getUTCMonth() + 1;

    const { masterExcelPath, reportOutputDir, pythonBin } = env.reports;
    const reportScriptPath = env.reports.reportScriptPath || resolveDefaultReportScriptPath();
    if (!reportScriptPath || !masterExcelPath || !reportOutputDir) {
      throw new HttpError(
        503,
        "Report export is not configured (set MASTER_EXCEL_PATH and REPORT_OUTPUT_DIR, and optionally REPORT_SCRIPT_PATH)"
      );
    }

    if (!fs.existsSync(reportScriptPath) || !fs.existsSync(masterExcelPath)) {
      throw new HttpError(
        503,
        "Configured report script or master_sales_data.xlsx was not found on disk"
      );
    }

    const monthName = MONTH_NAMES[month];
    const filename =
      format === "xlsx"
        ? `Sales_Report_${monthName}_${year}.xlsx`
        : `Sales_Presentation_${monthName}_${year}.pptx`;
    const targetPath = path.join(reportOutputDir, filename);

    let needsGeneration = Boolean(query.regenerate) || !fs.existsSync(targetPath);
    if (!needsGeneration && fs.existsSync(targetPath)) {
      const targetMtime = fs.statSync(targetPath).mtimeMs;
      const excelMtime = fs.statSync(masterExcelPath).mtimeMs;
      const scriptMtime = fs.statSync(reportScriptPath).mtimeMs;
      if (excelMtime > targetMtime || scriptMtime > targetMtime) {
        needsGeneration = true;
      }
    }

    if (needsGeneration) {
      const runnerPath = resolveReportRunnerPath();
      if (!fs.existsSync(runnerPath)) {
        throw new HttpError(500, `Report runner script missing: ${runnerPath}`);
      }
      await execFileAsync(
        pythonBin,
        [
          runnerPath,
          "--script",
          reportScriptPath,
          "--data",
          masterExcelPath,
          "--output-dir",
          reportOutputDir,
          "--year",
          String(year),
          "--month",
          String(month),
        ],
        { maxBuffer: 20 * 1024 * 1024, timeout: 180_000 }
      );
    }

    if (!fs.existsSync(targetPath)) {
      throw new HttpError(500, `Expected report file was not generated: ${filename}`);
    }

    const mimeType =
      format === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "application/vnd.openxmlformats-officedocument.presentationml.presentation";

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.sendFile(targetPath);
  })
);

interface AppraisalWindow {
  periodType: "quarterly" | "yearly";
  year: number;
  quarter: number | null;
  label: string;
  months: Array<{ year: number; month: number }>;
  priorMonths: Array<{ year: number; month: number }>;
  isComplete: boolean;
}

function buildAppraisalSummary(params: {
  label: string;
  id: string | null;
  regionName?: string | null;
  territoryName?: string | null;
  months: Array<{ year: number; month: number }>;
  priorMonths: Array<{ year: number; month: number }>;
  targets: Array<{
    repId: string | null;
    regionId: string | null;
    year: number;
    month: number;
    salesTarget: Prisma.Decimal;
    salesActual: Prisma.Decimal;
    collectionTarget: Prisma.Decimal | null;
    collectionActual: Prisma.Decimal | null;
  }>;
  collections: Array<{
    repId: string | null;
    regionId: string | null;
    year: number;
    month: number;
    salesBilled: Prisma.Decimal;
    collectionsReceived: Prisma.Decimal;
  }>;
  dealerPerfs: Array<{
    distributorId: string;
    repId: string | null;
    regionId: string | null;
    year: number;
    month: number;
    actual: Prisma.Decimal;
  }>;
  filterByRegionId?: string;
  filterByRepId?: string;
}) {
  const inMonths = (
    item: { year: number; month: number },
    list: Array<{ year: number; month: number }>
  ) => list.some((m) => m.year === item.year && m.month === item.month);

  const matchScope = (item: { regionId: string | null; repId: string | null }) =>
    (params.filterByRegionId === undefined || item.regionId === params.filterByRegionId) &&
    (params.filterByRepId === undefined || item.repId === params.filterByRepId);

  const curTargets = params.targets.filter(
    (t) => matchScope(t) && inMonths(t, params.months)
  );
  const curCols = params.collections.filter(
    (c) => matchScope(c) && inMonths(c, params.months)
  );

  const salesTarget = curTargets.reduce((s, t) => s + Number(t.salesTarget), 0);
  const salesActual = curTargets.reduce((s, t) => s + Number(t.salesActual), 0);
  const salesAchievementPct = salesTarget > 0 ? salesActual / salesTarget : null;
  const salesKpi = scoreSalesKpi(salesAchievementPct);

  const salesBilledKes =
    curCols.length > 0
      ? curCols.reduce((s, c) => s + Number(c.salesBilled), 0)
      : curTargets.reduce(
          (s, t) => s + (t.collectionTarget ? Number(t.collectionTarget) : 0),
          0
        );
  const collectionsKes =
    curCols.length > 0
      ? curCols.reduce((s, c) => s + Number(c.collectionsReceived), 0)
      : curTargets.reduce(
          (s, t) => s + (t.collectionActual ? Number(t.collectionActual) : 0),
          0
        );
  const collectionRate = salesBilledKes > 0 ? collectionsKes / salesBilledKes : null;
  const colKpi = scoreCollectionRate(collectionRate);

  const countActiveOutlets = (monthList: Array<{ year: number; month: number }>) => {
    if (monthList.length === 0) return 0;
    const monthsByDist = new Map<string, Set<string>>();
    for (const dp of params.dealerPerfs) {
      if (!matchScope(dp) || Number(dp.actual) <= 0 || !inMonths(dp, monthList)) continue;
      const set = monthsByDist.get(dp.distributorId) ?? new Set<string>();
      set.add(`${dp.year}-${dp.month}`);
      monthsByDist.set(dp.distributorId, set);
    }
    const threshold = Math.min(2, monthList.length);
    let active = 0;
    for (const s of monthsByDist.values()) {
      if (s.size >= threshold) active += 1;
    }
    return active;
  };

  const currActiveOutlets = countActiveOutlets(params.months);
  const priorActiveOutlets = countActiveOutlets(params.priorMonths);
  const outletKpi = scoreOutletGrowth(currActiveOutlets, priorActiveOutlets);
  const overall = computeOverallAppraisal(
    salesKpi.points,
    colKpi.points,
    outletKpi.points
  );

  return {
    id: params.id,
    name: params.label,
    region: params.regionName ?? null,
    territory: params.territoryName ?? null,
    salesTarget,
    salesActual,
    salesAchievementPct,
    salesPoints: salesKpi.points,
    salesRating: salesKpi.rating,
    salesBilledKes,
    collectionsKes,
    collectionRate,
    collectionPoints: colKpi.points,
    collectionRating: colKpi.rating,
    priorActiveOutlets,
    currActiveOutlets,
    outletGrowthPct: outletKpi.growthPct,
    outletPoints: outletKpi.points,
    outletRating: outletKpi.rating,
    totalScore: overall.totalScore,
    maxScore: overall.maxScore,
    scorePct: overall.scorePct,
    overallRating: overall.overallRating,
  };
}

// Role-based Quarterly & Yearly Appraisals (matching Sheet 15 scoring rubric).
reportsRouter.get(
  "/appraisals",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = appraisalsQuerySchema.parse(req.query);

    const distinctPeriods = await prisma.target.findMany({
      distinct: ["year", "month"],
      select: { year: true, month: true },
      orderBy: [{ year: "desc" }, { month: "desc" }],
    });

    const quarterMap = new Map<string, { year: number; quarter: number; months: number[] }>();
    const yearMap = new Map<number, number[]>();

    for (const p of distinctPeriods) {
      const q = Math.floor((p.month - 1) / 3) + 1;
      const qKey = `${p.year}-Q${q}`;
      const qEntry = quarterMap.get(qKey) ?? { year: p.year, quarter: q, months: [] };
      qEntry.months.push(p.month);
      quarterMap.set(qKey, qEntry);

      const yList = yearMap.get(p.year) ?? [];
      yList.push(p.month);
      yearMap.set(p.year, yList);
    }

    const availableQuarters = Array.from(quarterMap.values())
      .map((q) => ({
        year: q.year,
        quarter: q.quarter,
        label: `Q${q.quarter} ${q.year}`,
        monthsPresent: [...q.months].sort((a, b) => a - b),
        isComplete: q.months.length === 3,
      }))
      .sort((a, b) => b.year - a.year || b.quarter - a.quarter);

    const availableYears = Array.from(yearMap.entries())
      .map(([y, months]) => ({
        year: y,
        label: `FY ${y}`,
        monthsPresent: [...months].sort((a, b) => a - b),
        isComplete: months.length === 12,
      }))
      .sort((a, b) => b.year - a.year);

    const toQuarterWindow = (year: number, quarter: number): AppraisalWindow => {
      const startMonth = (quarter - 1) * 3 + 1;
      const months = [startMonth, startMonth + 1, startMonth + 2].map((m) => ({
        year,
        month: m,
      }));
      const priorQ = quarter === 1 ? 4 : quarter - 1;
      const priorY = quarter === 1 ? year - 1 : year;
      const priorStart = (priorQ - 1) * 3 + 1;
      const priorMonths = [priorStart, priorStart + 1, priorStart + 2].map((m) => ({
        year: priorY,
        month: m,
      }));
      const match = availableQuarters.find((q) => q.year === year && q.quarter === quarter);
      return {
        periodType: "quarterly",
        year,
        quarter,
        label: `Q${quarter} ${year}`,
        months,
        priorMonths,
        isComplete: match?.isComplete ?? false,
      };
    };

    const toYearWindow = (year: number): AppraisalWindow => {
      const months = Array.from({ length: 12 }, (_, idx) => ({ year, month: idx + 1 }));
      const priorMonths = Array.from({ length: 12 }, (_, idx) => ({
        year: year - 1,
        month: idx + 1,
      }));
      const match = availableYears.find((y) => y.year === year);
      return {
        periodType: "yearly",
        year,
        quarter: null,
        label: `FY ${year}`,
        months,
        priorMonths,
        isComplete: match?.isComplete ?? false,
      };
    };

    const now = new Date();
    let selectedWindow: AppraisalWindow;
    if (query.periodType === "quarterly") {
      if (query.year !== undefined && query.quarter !== undefined) {
        selectedWindow = toQuarterWindow(query.year, query.quarter);
      } else {
        const defaultQ =
          availableQuarters.find((q) => q.isComplete) ??
          availableQuarters[0] ?? {
            year: now.getUTCFullYear(),
            quarter: Math.floor(now.getUTCMonth() / 3) + 1,
          };
        selectedWindow = toQuarterWindow(defaultQ.year, defaultQ.quarter);
      }
    } else {
      const targetYear =
        query.year ?? availableYears[0]?.year ?? now.getUTCFullYear();
      selectedWindow = toYearWindow(targetYear);
    }

    const actor = req.user!;
    const targetScope: Prisma.TargetWhereInput =
      actor.role === "rep"
        ? { repId: actor.id }
        : actor.role === "regional_manager"
        ? { regionId: actor.regionId ?? "__none__" }
        : {};
    const colScope: Prisma.DistributorCollectionMonthlyWhereInput =
      actor.role === "rep"
        ? { repId: actor.id }
        : actor.role === "regional_manager"
        ? { regionId: actor.regionId ?? "__none__" }
        : {};
    const dealerScope: Prisma.DealerMonthlyPerformanceWhereInput =
      actor.role === "rep"
        ? { repId: actor.id }
        : actor.role === "regional_manager"
        ? { regionId: actor.regionId ?? "__none__" }
        : {};

    const [regions, reps, allTargets, allCollections, allDealerPerfs] =
      await Promise.all([
        prisma.region.findMany({
          where:
            actor.role === "regional_manager"
              ? { id: actor.regionId ?? "__none__" }
              : actor.role === "rep"
              ? { id: "__none__" }
              : {},
          orderBy: { name: "asc" },
        }),
        prisma.user.findMany({
          where: {
            role: "rep",
            ...(actor.role === "rep"
              ? { id: actor.id }
              : actor.role === "regional_manager"
              ? { regionId: actor.regionId ?? "__none__" }
              : {}),
          },
          select: {
            id: true,
            name: true,
            regionId: true,
            region: { select: { name: true } },
            territory: { select: { name: true } },
          },
          orderBy: { name: "asc" },
        }),
        prisma.target.findMany({ where: targetScope }),
        prisma.distributorCollectionMonthly.findMany({ where: colScope }),
        prisma.dealerMonthlyPerformance.findMany({
          where: dealerScope,
          select: {
            distributorId: true,
            repId: true,
            regionId: true,
            year: true,
            month: true,
            actual: true,
          },
        }),
      ]);

    const canViewNational =
      actor.role === "csuite" ||
      actor.role === "national_manager" ||
      actor.role === "admin";

    const national = canViewNational
      ? buildAppraisalSummary({
          id: "national",
          label: "National / Global",
          months: selectedWindow.months,
          priorMonths: selectedWindow.priorMonths,
          targets: allTargets,
          collections: allCollections,
          dealerPerfs: allDealerPerfs,
        })
      : null;

    const regionRows =
      actor.role === "rep"
        ? []
        : regions.map((reg) =>
            buildAppraisalSummary({
              id: reg.id,
              label: reg.name,
              regionName: reg.name,
              months: selectedWindow.months,
              priorMonths: selectedWindow.priorMonths,
              targets: allTargets,
              collections: allCollections,
              dealerPerfs: allDealerPerfs,
              filterByRegionId: reg.id,
            })
          );

    const activeRepIdsInPeriod = new Set(
      allTargets
        .filter(
          (t) =>
            t.repId &&
            selectedWindow.months.some(
              (m) => m.year === t.year && m.month === t.month
            )
        )
        .map((t) => t.repId!)
    );

    const repRows = reps
      .filter((r) => activeRepIdsInPeriod.has(r.id) || actor.role === "rep")
      .map((r) =>
        buildAppraisalSummary({
          id: r.id,
          label: r.name,
          regionName: r.region?.name ?? "Unassigned",
          territoryName: r.territory?.name ?? "Unassigned",
          months: selectedWindow.months,
          priorMonths: selectedWindow.priorMonths,
          targets: allTargets,
          collections: allCollections,
          dealerPerfs: allDealerPerfs,
          filterByRepId: r.id,
        })
      )
      .sort((a, b) => b.totalScore - a.totalScore || b.salesActual - a.salesActual);

    const historyWindows: AppraisalWindow[] = [
      ...availableQuarters.map((q) => toQuarterWindow(q.year, q.quarter)),
      ...availableYears.map((y) => toYearWindow(y.year)),
    ];

    const historyFilter =
      actor.role === "rep"
        ? { filterByRepId: actor.id, label: reps[0]?.name ?? "My Appraisal" }
        : actor.role === "regional_manager"
        ? {
            filterByRegionId: actor.regionId ?? "__none__",
            label: regions[0]?.name ?? "My Region",
          }
        : { label: "National / Global" };

    const history = historyWindows.map((win) => {
      const summary = buildAppraisalSummary({
        id: win.label,
        label: historyFilter.label,
        months: win.months,
        priorMonths: win.priorMonths,
        targets: allTargets,
        collections: allCollections,
        dealerPerfs: allDealerPerfs,
        filterByRegionId: historyFilter.filterByRegionId,
        filterByRepId: historyFilter.filterByRepId,
      });
      return {
        periodType: win.periodType,
        year: win.year,
        quarter: win.quarter,
        label: win.label,
        isComplete: win.isComplete,
        salesTarget: summary.salesTarget,
        salesActual: summary.salesActual,
        salesAchievementPct: summary.salesAchievementPct,
        collectionRate: summary.collectionRate,
        outletGrowthPct: summary.outletGrowthPct,
        totalScore: summary.totalScore,
        maxScore: summary.maxScore,
        scorePct: summary.scorePct,
        overallRating: summary.overallRating,
      };
    });

    return res.json({
      periodType: selectedWindow.periodType,
      selectedPeriod: {
        year: selectedWindow.year,
        quarter: selectedWindow.quarter,
        label: selectedWindow.label,
        isComplete: selectedWindow.isComplete,
      },
      availableQuarters,
      availableYears,
      national,
      regions: regionRows,
      reps: repRows,
      history,
    });
  })
);
