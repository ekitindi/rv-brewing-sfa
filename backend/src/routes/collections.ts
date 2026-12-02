import { Router } from "express";
import { PaymentMethod, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { classifyCollectionRate } from "../lib/reportMath";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

export const collectionsRouter = Router();
collectionsRouter.use(requireAuth);

const listCollectionsQuerySchema = z.object({
  repId: z.string().uuid().optional(),
  outletId: z.string().uuid().optional(),
  distributorId: z.string().uuid().optional(),
  paymentMethod: z.nativeEnum(PaymentMethod).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

const summaryQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

const createCollectionSchema = z.object({
  outletId: z.string().uuid().optional(),
  distributorId: z.string().uuid().optional(),
  amount: z.number().positive("amount must be positive"),
  currency: z.string().trim().min(3).max(3).default("KES"),
  paymentMethod: z.nativeEnum(PaymentMethod),
  collectionDatetime: z.string().datetime().optional(),
  referenceNumber: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  externalId: z.string().trim().min(1).optional(),
  deviceId: z.string().trim().min(1).optional(),
});

function buildCollectionScopeWhere(
  user: NonNullable<AuthedRequest["user"]>
): Prisma.CollectionWhereInput {
  const { role, id, regionId } = user;
  if (role === "rep") return { repId: id };
  if (role === "regional_manager") return { rep: { regionId: regionId ?? "__none__" } };
  if (role === "national_manager" || role === "csuite" || role === "admin") return {};
  return { repId: id };
}

collectionsRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = listCollectionsQuerySchema.parse(req.query);
    const scopeWhere = buildCollectionScopeWhere(req.user!);

    const dateFilter: Prisma.DateTimeFilter | undefined =
      query.from || query.to
        ? {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          }
        : undefined;

    const where: Prisma.CollectionWhereInput = {
      ...scopeWhere,
      ...(query.repId && req.user!.role !== "rep" ? { repId: query.repId } : {}),
      ...(query.outletId ? { outletId: query.outletId } : {}),
      ...(query.distributorId ? { distributorId: query.distributorId } : {}),
      ...(query.paymentMethod ? { paymentMethod: query.paymentMethod } : {}),
      ...(dateFilter ? { collectionDatetime: dateFilter } : {}),
    };

    const collections = await prisma.collection.findMany({
      where,
      orderBy: { collectionDatetime: "desc" },
      take: query.limit,
      include: {
        outlet: { select: { id: true, name: true } },
        distributor: { select: { id: true, name: true } },
        rep: { select: { id: true, name: true } },
      },
    });

    return res.json(
      collections.map((c) => ({
        ...c,
        amount: Number(c.amount),
      }))
    );
  })
);

collectionsRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = createCollectionSchema.parse(req.body);
    const deviceId = data.deviceId ?? req.header("x-device-id") ?? undefined;

    if (data.externalId) {
      const existing = await prisma.collection.findUnique({
        where: { externalId: data.externalId },
      });
      if (existing) {
        return res.status(200).json({
          ...existing,
          amount: Number(existing.amount),
          deduplicated: true,
        });
      }
    }

    const collection = await prisma.collection.create({
      data: {
        outletId: data.outletId,
        distributorId: data.distributorId,
        repId: req.user!.id,
        amount: data.amount,
        currency: data.currency,
        paymentMethod: data.paymentMethod,
        collectionDatetime: data.collectionDatetime
          ? new Date(data.collectionDatetime)
          : new Date(),
        referenceNumber: data.referenceNumber,
        notes: data.notes,
        ...(data.externalId ? { externalId: data.externalId } : {}),
      },
    });

    if (deviceId) {
      await prisma.syncLog.create({
        data: {
          deviceId,
          userId: req.user!.id,
          entityType: "Collection",
          entityId: collection.id,
          status: "synced",
        },
      });
    }

    return res.status(201).json({
      ...collection,
      amount: Number(collection.amount),
    });
  })
);

// Aggregate collection rate — combines live mobile collections with monthly
// DistributorCollectionMonthly records from master_sales_data.xlsx.
collectionsRouter.get(
  "/summary",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = summaryQuerySchema.parse(req.query);
    const scopeWhere = buildCollectionScopeWhere(req.user!);

    let fromDate = query.from ? new Date(query.from) : undefined;
    let toDate = query.to ? new Date(query.to) : undefined;

    if (!fromDate && !toDate && query.year !== undefined) {
      if (query.month !== undefined) {
        fromDate = new Date(Date.UTC(query.year, query.month - 1, 1, 0, 0, 0));
        toDate = new Date(Date.UTC(query.year, query.month, 0, 23, 59, 59, 999));
      } else {
        fromDate = new Date(Date.UTC(query.year, 0, 1, 0, 0, 0));
        toDate = new Date(Date.UTC(query.year, 11, 31, 23, 59, 59, 999));
      }
    }

    const dateFilter: Prisma.DateTimeFilter | undefined =
      fromDate || toDate
        ? {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          }
        : undefined;

    const collections = await prisma.collection.findMany({
      where: {
        ...scopeWhere,
        ...(dateFilter ? { collectionDatetime: dateFilter } : {}),
      },
    });

    const byPaymentMethod: Record<PaymentMethod, number> = {
      cash: 0,
      mpesa: 0,
      cheque: 0,
      bank_transfer: 0,
    };

    let liveTotal = 0;
    for (const c of collections) {
      const amt = Number(c.amount);
      liveTotal += amt;
      byPaymentMethod[c.paymentMethod] += amt;
    }

    const now = new Date();
    const targetYear = query.year ?? now.getUTCFullYear();
    const targetMonth = query.month ?? now.getUTCMonth() + 1;

    const { role, id, regionId } = req.user!;
    const monthlyScope: Prisma.DistributorCollectionMonthlyWhereInput =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { regionId: regionId ?? "__none__" }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { repId: id };

    const monthlyRows = await prisma.distributorCollectionMonthly.findMany({
      where: {
        ...monthlyScope,
        year: targetYear,
        ...(query.month !== undefined || query.year === undefined ? { month: targetMonth } : {}),
      },
    });

    const monthlyBilled = monthlyRows.reduce((s, r) => s + Number(r.salesBilled), 0);
    const monthlyCollected = monthlyRows.reduce(
      (s, r) => s + Number(r.collectionsReceived),
      0
    );

    const targetScope: Prisma.TargetWhereInput =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { regionId: regionId ?? "__none__" }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { repId: id };

    const targets = await prisma.target.findMany({
      where: {
        ...targetScope,
        year: targetYear,
        ...(query.month !== undefined || query.year === undefined ? { month: targetMonth } : {}),
      },
    });

    const targetBilled = targets.reduce(
      (sum, t) => sum + (t.collectionTarget ? Number(t.collectionTarget) : 0),
      0
    );

    const totalCollected = monthlyRows.length > 0 ? monthlyCollected + liveTotal : liveTotal;
    const effectiveCount = collections.length + monthlyRows.length;
    const collectionTarget = monthlyBilled > 0 ? monthlyBilled : targetBilled;
    const collectionRate = collectionTarget > 0 ? totalCollected / collectionTarget : null;

    if (monthlyRows.length > 0 && liveTotal === 0) {
      byPaymentMethod.bank_transfer = monthlyCollected;
    }

    return res.json({
      totalCollected,
      salesBilled: collectionTarget > 0 ? collectionTarget : null,
      count: effectiveCount,
      byPaymentMethod,
      collectionTarget: collectionTarget > 0 ? collectionTarget : null,
      collectionRate,
      actionTier: classifyCollectionRate(collectionRate),
    });
  })
);
