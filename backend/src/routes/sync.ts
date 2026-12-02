import { Router } from "express";
import { Prisma, SyncStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { classifyCollectionRate, getQuarterInfo } from "../lib/reportMath";
import { AuthedRequest, requireAuth } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";
import { formatOutlet } from "./outlets";
import { formatVisit } from "./visits";

export const syncRouter = Router();
syncRouter.use(requireAuth);

const listLogsQuerySchema = z.object({
  status: z.nativeEnum(SyncStatus).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

const createLogSchema = z.object({
  deviceId: z.string().trim().min(1, "deviceId is required"),
  entityType: z.string().trim().min(1, "entityType is required"),
  entityId: z.string().trim().min(1, "entityId is required"),
  status: z.nativeEnum(SyncStatus).default(SyncStatus.synced),
});

syncRouter.get(
  "/bootstrap",
  asyncHandler(async (req: AuthedRequest, res) => {
    const actor = req.user!;
    const now = new Date();

    const [profile, regions, skus, latestTargets] = await Promise.all([
      prisma.user.findUnique({
        where: { id: actor.id },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          role: true,
          regionId: true,
          territoryId: true,
          active: true,
          region: { select: { id: true, name: true } },
          territory: { select: { id: true, name: true, regionId: true } },
        },
      }),
      prisma.region.findMany({
        orderBy: { name: "asc" },
        include: {
          territories: {
            orderBy: { name: "asc" },
            select: { id: true, name: true, regionId: true },
          },
        },
      }),
      prisma.sKU.findMany({
        where: { active: true },
        orderBy: { name: "asc" },
      }),
      prisma.target.findMany({
        distinct: ["year", "month"],
        select: { year: true, month: true },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        take: 1,
      }),
    ]);

    if (!profile) {
      throw new HttpError(404, "Authenticated user not found");
    }

    const effectiveTerritoryId = profile.territoryId ?? actor.territoryId;
    const effectiveRegionId = profile.regionId ?? actor.regionId;

    const outletWhere: Prisma.OutletWhereInput =
      actor.role === "rep"
        ? {
            OR: [
              { assignedRepId: actor.id },
              ...(effectiveTerritoryId ? [{ territoryId: effectiveTerritoryId }] : []),
            ],
          }
        : actor.role === "regional_manager"
        ? { territory: { regionId: effectiveRegionId ?? "__none__" } }
        : {};

    const latestPeriod = latestTargets[0] ?? {
      year: now.getUTCFullYear(),
      month: now.getUTCMonth() + 1,
    };
    const qInfo = getQuarterInfo(latestPeriod.year, latestPeriod.month);

    const monthStart = new Date(
      Date.UTC(latestPeriod.year, latestPeriod.month - 1, 1, 0, 0, 0, 0)
    );
    const monthEnd = new Date(
      Date.UTC(latestPeriod.year, latestPeriod.month, 0, 23, 59, 59, 999)
    );
    const qtrStart = new Date(
      Date.UTC(latestPeriod.year, qInfo.startMonth - 1, 1, 0, 0, 0, 0)
    );

    const visitScope: Prisma.VisitWhereInput =
      actor.role === "rep" ? { repId: actor.id } : {};
    const collectionScope: Prisma.CollectionWhereInput =
      actor.role === "rep" ? { repId: actor.id } : {};

    const [
      outlets,
      recentVisits,
      recentCollections,
      repTargets,
      monthlyCollections,
      qtdLiveCollections,
      allRepMtdTargets,
    ] = await Promise.all([
      prisma.outlet.findMany({
        where: outletWhere,
        orderBy: { name: "asc" },
        take: 500,
      }),
      prisma.visit.findMany({
        where: visitScope,
        orderBy: { visitDatetime: "desc" },
        take: 30,
        include: {
          outlet: { select: { id: true, name: true } },
          shareOfShelf: true,
          deliveries: true,
        },
      }),
      prisma.collection.findMany({
        where: collectionScope,
        orderBy: { collectionDatetime: "desc" },
        take: 30,
        include: {
          outlet: { select: { id: true, name: true } },
          distributor: { select: { id: true, name: true } },
        },
      }),
      prisma.target.findMany({
        where: {
          repId: actor.id,
          year: latestPeriod.year,
          month: { lte: latestPeriod.month },
        },
      }),
      prisma.distributorCollectionMonthly.findMany({
        where: {
          repId: actor.id,
          year: latestPeriod.year,
          month: { lte: latestPeriod.month },
        },
      }),
      prisma.collection.findMany({
        where: {
          repId: actor.id,
          collectionDatetime: { gte: qtrStart, lte: monthEnd },
        },
      }),
      prisma.target.findMany({
        where: {
          year: latestPeriod.year,
          month: latestPeriod.month,
          repId: { not: null },
        },
        select: { repId: true, salesTarget: true, salesActual: true },
      }),
    ]);

    const sumSales = (rows: typeof repTargets) => {
      let salesTarget = 0;
      let salesActual = 0;
      for (const r of rows) {
        salesTarget += Number(r.salesTarget);
        salesActual += Number(r.salesActual);
      }
      return {
        salesTarget,
        salesActual,
        achievementPct: salesTarget > 0 ? salesActual / salesTarget : null,
      };
    };

    const mtdSales = sumSales(
      repTargets.filter((t) => t.month === latestPeriod.month)
    );
    const qtdSales = sumSales(
      repTargets.filter(
        (t) => t.month >= qInfo.startMonth && t.month <= latestPeriod.month
      )
    );
    const ytdSales = sumSales(repTargets);

    const sumCollections = (
      monthlyRows: typeof monthlyCollections,
      liveRows: typeof qtdLiveCollections,
      minMonth: number,
      maxMonth: number
    ) => {
      const mFiltered = monthlyRows.filter(
        (r) => r.month >= minMonth && r.month <= maxMonth
      );
      const billedFromMonthly = mFiltered.reduce(
        (s, r) => s + Number(r.salesBilled),
        0
      );
      const collectedFromMonthly = mFiltered.reduce(
        (s, r) => s + Number(r.collectionsReceived),
        0
      );

      const targetRows = repTargets.filter(
        (t) => t.month >= minMonth && t.month <= maxMonth
      );
      const billedFromTargets = targetRows.reduce(
        (s, t) => s + (t.collectionTarget ? Number(t.collectionTarget) : 0),
        0
      );

      const salesBilled =
        billedFromMonthly > 0 ? billedFromMonthly : billedFromTargets;
      const liveSum = liveRows.reduce((s, c) => s + Number(c.amount), 0);
      const collectionsReceived = collectedFromMonthly + liveSum;
      const collectionRate =
        salesBilled > 0 ? collectionsReceived / salesBilled : null;
      return {
        salesBilled,
        collectionsReceived,
        collectionRate,
        actionTier: classifyCollectionRate(collectionRate),
      };
    };

    const mtdLiveCols = qtdLiveCollections.filter(
      (c) => c.collectionDatetime >= monthStart && c.collectionDatetime <= monthEnd
    );
    const mtdCollections = sumCollections(
      monthlyCollections,
      mtdLiveCols,
      latestPeriod.month,
      latestPeriod.month
    );
    const qtdCollections = sumCollections(
      monthlyCollections,
      qtdLiveCollections,
      qInfo.startMonth,
      latestPeriod.month
    );

    const repRankList = allRepMtdTargets
      .filter((t): t is { repId: string; salesTarget: Prisma.Decimal; salesActual: Prisma.Decimal } => Boolean(t.repId))
      .map((t) => {
        const tgt = Number(t.salesTarget);
        const act = Number(t.salesActual);
        return {
          repId: t.repId,
          ach: tgt > 0 ? act / tgt : -1,
          actual: act,
        };
      })
      .sort((a, b) => b.ach - a.ach || b.actual - a.actual);

    const rankIdx = repRankList.findIndex((r) => r.repId === actor.id);

    return res.json({
      serverTime: now.toISOString(),
      user: profile,
      regions,
      outlets: outlets.map(formatOutlet),
      skus: skus.map((s) => ({
        ...s,
        unitPrice: Number(s.unitPrice),
      })),
      latestPeriod: {
        year: latestPeriod.year,
        month: latestPeriod.month,
        quarter: `Q${qInfo.quarter}`,
      },
      performance: {
        mtd: { ...mtdSales, ...mtdCollections },
        qtd: { ...qtdSales, ...qtdCollections },
        ytd: ytdSales,
        peerRank: rankIdx >= 0 ? rankIdx + 1 : null,
        totalReps: repRankList.length,
      },
      recentVisits: recentVisits.map(formatVisit),
      recentCollections: recentCollections.map((c) => ({
        ...c,
        amount: Number(c.amount),
      })),
    });
  })
);

syncRouter.get(
  "/logs",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = listLogsQuerySchema.parse(req.query);
    const actor = req.user!;

    const scopeWhere: Prisma.SyncLogWhereInput =
      actor.role === "rep"
        ? { userId: actor.id }
        : actor.role === "regional_manager"
        ? { user: { regionId: actor.regionId ?? "__none__" } }
        : {};

    const logs = await prisma.syncLog.findMany({
      where: {
        ...scopeWhere,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: { syncedAt: "desc" },
      take: query.limit,
      include: {
        user: { select: { id: true, name: true, role: true } },
      },
    });

    return res.json(logs);
  })
);

syncRouter.post(
  "/logs",
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = createLogSchema.parse(req.body);
    const created = await prisma.syncLog.create({
      data: {
        deviceId: data.deviceId,
        userId: req.user!.id,
        entityType: data.entityType,
        entityId: data.entityId,
        status: data.status,
      },
    });
    return res.status(201).json(created);
  })
);
