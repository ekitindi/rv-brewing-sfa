import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import {
  classifyCollectionRate,
  classifyDistributorActivity,
  getQuarterInfo,
} from "../lib/reportMath";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

const periodQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

const churnQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  activeThreshold: z.coerce.number().int().min(1).max(3).default(2),
});

function buildTargetScopeWhere(
  user: NonNullable<AuthedRequest["user"]>
): Prisma.TargetWhereInput {
  const { role, id, regionId } = user;
  if (role === "rep") return { repId: id };
  if (role === "regional_manager") return { regionId: regionId ?? "__none__" };
  if (role === "national_manager" || role === "csuite" || role === "admin") return {};
  return { repId: id };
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

// MTD/QTD achievement per rep — reproduces the core metric from the legacy
// monthly_report_proper.py, computed live from Postgres instead of a monthly file.
reportsRouter.get(
  "/achievement",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = periodQuerySchema.parse(req.query);
    const now = new Date();
    const y = query.year ?? now.getFullYear();
    const m = query.month ?? now.getMonth() + 1;

    const scopeWhere = buildTargetScopeWhere(req.user!);

    const targets = await prisma.target.findMany({
      where: { year: y, month: m, ...scopeWhere },
      include: { rep: true, region: true, territory: true },
    });

    const rows = targets.map((t) => {
      const salesTarget = Number(t.salesTarget);
      const salesActual = Number(t.salesActual);
      const collectionTarget = t.collectionTarget ? Number(t.collectionTarget) : null;
      const collectionActual = t.collectionActual ? Number(t.collectionActual) : 0;

      return {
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
    const scopeWhere = buildTargetScopeWhere(req.user!);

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

// Rolling 3-month distributor/outlet activity & churn rollup (docs/DATA_DICTIONARY.md).
reportsRouter.get(
  "/churn",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = churnQuerySchema.parse(req.query);
    const now = new Date();
    const year = query.year ?? now.getFullYear();
    const month = query.month ?? now.getMonth() + 1;

    const windowEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    const windowStart = new Date(Date.UTC(year, month - 3, 1, 0, 0, 0, 0));

    const { role, id, regionId } = req.user!;
    const outletScope: Prisma.OutletWhereInput =
      role === "rep"
        ? { assignedRepId: id }
        : role === "regional_manager"
        ? { territory: { regionId: regionId ?? "__none__" } }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { assignedRepId: id };

    const outlets = await prisma.outlet.findMany({
      where: {
        ...outletScope,
        status: "active",
      },
      include: {
        territory: { include: { region: true } },
        deliveries: {
          where: {
            deliveryDatetime: { gte: windowStart, lte: windowEnd },
          },
          select: { deliveryDatetime: true, lineTotal: true },
        },
        collections: {
          where: {
            collectionDatetime: { gte: windowStart, lte: windowEnd },
          },
          select: { collectionDatetime: true, amount: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const rows = outlets.map((o) => {
      const activeMonths = new Set<string>();
      for (const d of o.deliveries) {
        const dt = d.deliveryDatetime;
        activeMonths.add(`${dt.getUTCFullYear()}-${dt.getUTCMonth() + 1}`);
      }
      for (const c of o.collections) {
        const dt = c.collectionDatetime;
        activeMonths.add(`${dt.getUTCFullYear()}-${dt.getUTCMonth() + 1}`);
      }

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
        activeMonthsCount,
        deliveryCount: o.deliveries.length,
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

// Calls out to the Python reporting microservice (see docs/PROJECT_PLAN.md Phase 1
// item 5 / Phase 2 item 7) to generate the familiar Excel/PPTX exports on demand.
reportsRouter.get("/export/:format", (req: AuthedRequest, res) => {
  const { format } = req.params; // "xlsx" | "pptx"
  return res.status(501).json({
    error: `Export to ${format} not yet implemented — wire this to the Python reporting service`,
  });
});
