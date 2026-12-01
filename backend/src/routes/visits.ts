import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

export const visitsRouter = Router();
visitsRouter.use(requireAuth);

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
  competitorObservations: z.array(competitorObsSchema).default([]),
  shareOfShelf: shareOfShelfSchema.optional(),
  deliveries: z.array(deliverySchema).default([]),
});

// Create a visit with nested competitor observations, share-of-shelf, and deliveries
// in one call — mirrors the single-screen capture flow in the mobile app so the whole
// visit syncs as one atomic unit.
visitsRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = createVisitSchema.parse(req.body);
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
        competitorObs: { create: data.competitorObservations },
        shareOfShelf: data.shareOfShelf ? { create: data.shareOfShelf } : undefined,
        deliveries: { create: deliveryCreates },
      },
      include: { competitorObs: true, shareOfShelf: true, deliveries: true },
    });

    return res.status(201).json(visit);
  })
);

visitsRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const { role, id, regionId } = req.user!;
    const where =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { outlet: { territory: { regionId } } }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { repId: id };

    const visits = await prisma.visit.findMany({
      where,
      orderBy: { visitDatetime: "desc" },
      take: 100,
      include: { outlet: true, deliveries: true },
    });
    return res.json(visits);
  })
);
