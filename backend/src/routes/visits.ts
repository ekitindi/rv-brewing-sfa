import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

export const visitsRouter = Router();
visitsRouter.use(requireAuth);

const listVisitsQuerySchema = z.object({
  repId: z.string().uuid().optional(),
  outletId: z.string().uuid().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

const competitorObsSchema = z.object({
  competitorBrand: z.string().trim().min(1),
  competitorSku: z.string().trim().optional(),
  shelfFacings: z.number().int().nonnegative().default(0),
  priceObserved: z.number().nonnegative().optional(),
  promoNotes: z.string().trim().optional(),
});

const shareOfShelfSchema = z.object({
  ourFacings: z.number().int().nonnegative(),
  totalFacings: z.number().int().nonnegative(),
});

const deliverySchema = z.object({
  skuId: z.string().uuid(),
  boxesDelivered: z.number().positive("boxesDelivered must be positive"),
  orderReference: z.string().trim().optional(),
});

const createVisitSchema = z.object({
  outletId: z.string().uuid("outletId must be a valid UUID"),
  visitDatetime: z.string().datetime().optional(),
  gpsLat: z.number().min(-90).max(90).optional(),
  gpsLng: z.number().min(-180).max(180).optional(),
  generalComments: z.string().optional(),
  externalId: z.string().trim().min(1).optional(),
  deviceId: z.string().trim().min(1).optional(),
  competitorObservations: z.array(competitorObsSchema).default([]),
  shareOfShelf: shareOfShelfSchema.optional(),
  deliveries: z.array(deliverySchema).default([]),
});

type NumericLike = Prisma.Decimal | number | string | null | undefined;

function toNumOrNull(val: NumericLike): number | null {
  return val !== null && val !== undefined ? Number(val) : null;
}

export function formatVisit<
  T extends {
    gpsLat?: NumericLike;
    gpsLng?: NumericLike;
    competitorObs?: Array<{ priceObserved?: NumericLike }>;
    deliveries?: Array<{
      boxesDelivered: Prisma.Decimal | number | string;
      unitValue: Prisma.Decimal | number | string;
      lineTotal: Prisma.Decimal | number | string;
    }>;
  },
>(visit: T) {
  return {
    ...visit,
    ...(visit.gpsLat !== undefined ? { gpsLat: toNumOrNull(visit.gpsLat) } : {}),
    ...(visit.gpsLng !== undefined ? { gpsLng: toNumOrNull(visit.gpsLng) } : {}),
    ...(visit.competitorObs
      ? {
          competitorObs: visit.competitorObs.map((c) => ({
            ...c,
            priceObserved: toNumOrNull(c.priceObserved),
          })),
        }
      : {}),
    ...(visit.deliveries
      ? {
          deliveries: visit.deliveries.map((d) => ({
            ...d,
            boxesDelivered: Number(d.boxesDelivered),
            unitValue: Number(d.unitValue),
            lineTotal: Number(d.lineTotal),
          })),
        }
      : {}),
  };
}

// Create a visit with nested competitor observations, share-of-shelf, and deliveries
// in one call — mirrors the single-screen capture flow in the mobile app so the whole
// visit syncs as one atomic unit (with optional externalId idempotency).
visitsRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = createVisitSchema.parse(req.body);
    const deviceId = data.deviceId ?? req.header("x-device-id") ?? undefined;

    if (data.externalId) {
      const existing = await prisma.visit.findUnique({
        where: { externalId: data.externalId },
        include: { competitorObs: true, shareOfShelf: true, deliveries: true },
      });
      if (existing) {
        return res.status(200).json({
          ...formatVisit(existing),
          deduplicated: true,
        });
      }
    }

    const visitTime = data.visitDatetime ? new Date(data.visitDatetime) : new Date();

    let deliveryCreates: Array<{
      skuId: string;
      outletId: string;
      repId: string;
      boxesDelivered: number;
      unitValue: number;
      lineTotal: number;
      deliveryDatetime: Date;
      orderReference?: string;
    }> = [];

    if (data.deliveries.length > 0) {
      const skuIds = [...new Set(data.deliveries.map((d) => d.skuId))];
      const skus = await prisma.sKU.findMany({ where: { id: { in: skuIds } } });
      const skuMap = new Map(skus.map((s) => [s.id, s]));

      const missingSkuIds = skuIds.filter((id) => !skuMap.has(id));
      if (missingSkuIds.length > 0) {
        throw new HttpError(400, `Unknown SKU id(s): ${missingSkuIds.join(", ")}`);
      }

      deliveryCreates = data.deliveries.map((d) => {
        const sku = skuMap.get(d.skuId)!;
        const unitValue = Number(sku.unitPrice);
        return {
          skuId: d.skuId,
          outletId: data.outletId,
          repId: req.user!.id,
          boxesDelivered: d.boxesDelivered,
          unitValue,
          lineTotal: Number((d.boxesDelivered * unitValue).toFixed(2)),
          deliveryDatetime: visitTime,
          orderReference: d.orderReference,
        };
      });
    }

    const visit = await prisma.visit.create({
      data: {
        outletId: data.outletId,
        repId: req.user!.id,
        visitDatetime: visitTime,
        gpsLat: data.gpsLat,
        gpsLng: data.gpsLng,
        generalComments: data.generalComments,
        ...(data.externalId ? { externalId: data.externalId } : {}),
        competitorObs: { create: data.competitorObservations },
        shareOfShelf: data.shareOfShelf ? { create: data.shareOfShelf } : undefined,
        deliveries: { create: deliveryCreates },
      },
      include: { competitorObs: true, shareOfShelf: true, deliveries: true },
    });

    if (deviceId) {
      await prisma.syncLog.create({
        data: {
          deviceId,
          userId: req.user!.id,
          entityType: "Visit",
          entityId: visit.id,
          status: "synced",
        },
      });
    }

    return res.status(201).json(formatVisit(visit));
  })
);

visitsRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = listVisitsQuerySchema.parse(req.query);
    const { role, id, regionId } = req.user!;

    const scopeWhere: Prisma.VisitWhereInput =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { outlet: { territory: { regionId: regionId ?? "__none__" } } }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { repId: id };

    const dateFilter: Prisma.DateTimeFilter | undefined =
      query.from || query.to
        ? {
            ...(query.from ? { gte: new Date(query.from) } : {}),
            ...(query.to ? { lte: new Date(query.to) } : {}),
          }
        : undefined;

    const where: Prisma.VisitWhereInput = {
      ...scopeWhere,
      ...(query.repId && role !== "rep" ? { repId: query.repId } : {}),
      ...(query.outletId ? { outletId: query.outletId } : {}),
      ...(dateFilter ? { visitDatetime: dateFilter } : {}),
    };

    const visits = await prisma.visit.findMany({
      where,
      orderBy: { visitDatetime: "desc" },
      take: query.limit,
      include: { outlet: true, deliveries: true },
    });
    return res.json(visits.map(formatVisit));
  })
);

visitsRouter.get(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res) => {
    const visit = await prisma.visit.findUnique({
      where: { id: req.params.id },
      include: {
        outlet: { include: { territory: true } },
        competitorObs: true,
        shareOfShelf: true,
        deliveries: { include: { sku: true } },
      },
    });

    if (!visit) {
      throw new HttpError(404, "Visit not found");
    }

    const { role, id, regionId } = req.user!;
    const allowed =
      role === "national_manager" ||
      role === "csuite" ||
      role === "admin" ||
      (role === "rep" && visit.repId === id) ||
      (role === "regional_manager" && visit.outlet.territory.regionId === regionId);

    if (!allowed) {
      throw new HttpError(403, "Insufficient permissions");
    }

    return res.json(formatVisit(visit));
  })
);
