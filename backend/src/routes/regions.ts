import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

export const regionsRouter = Router();
regionsRouter.use(requireAuth);

const createRegionSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  externalId: z.string().trim().min(1).optional().nullable(),
});

const updateRegionSchema = z.object({
  name: z.string().trim().min(1).optional(),
  externalId: z.string().trim().min(1).optional().nullable(),
});

const createTerritorySchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  externalId: z.string().trim().min(1).optional().nullable(),
});

const updateTerritorySchema = z.object({
  name: z.string().trim().min(1).optional(),
  regionId: z.string().uuid().optional(),
  externalId: z.string().trim().min(1).optional().nullable(),
});

regionsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const regions = await prisma.region.findMany({
      orderBy: { name: "asc" },
      include: {
        territories: {
          orderBy: { name: "asc" },
        },
        users: {
          select: {
            id: true,
            name: true,
            role: true,
            territoryId: true,
            active: true,
          },
          orderBy: { name: "asc" },
        },
      },
    });
    return res.json(regions);
  })
);

regionsRouter.post(
  "/",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const data = createRegionSchema.parse(req.body);
    const region = await prisma.region.create({
      data: {
        name: data.name,
        externalId: data.externalId ?? null,
      },
      include: { territories: true, users: true },
    });
    return res.status(201).json(region);
  })
);

// Declare static /territories/:id routes before /:regionId/territories or /:id to avoid route ambiguity.
regionsRouter.patch(
  "/territories/:id",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const data = updateTerritorySchema.parse(req.body);
    const existing = await prisma.territory.findUnique({
      where: { id: req.params.id },
      select: { id: true, regionId: true },
    });
    if (!existing) {
      throw new HttpError(404, "Territory not found");
    }

    const territory = await prisma.territory.update({
      where: { id: req.params.id },
      data,
    });

    if (data.regionId && data.regionId !== existing.regionId) {
      await prisma.user.updateMany({
        where: { territoryId: req.params.id },
        data: { regionId: data.regionId },
      });
    }

    return res.json(territory);
  })
);

regionsRouter.delete(
  "/territories/:id",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const existing = await prisma.territory.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!existing) {
      throw new HttpError(404, "Territory not found");
    }

    const [outletsCount, dealerCount, colCount] = await Promise.all([
      prisma.outlet.count({ where: { territoryId: req.params.id } }),
      prisma.dealerMonthlyPerformance.count({ where: { territoryId: req.params.id } }),
      prisma.distributorCollectionMonthly.count({ where: { territoryId: req.params.id } }),
    ]);

    if (outletsCount > 0 || dealerCount > 0 || colCount > 0) {
      throw new HttpError(
        409,
        "Cannot remove territory because it has linked outlets or historical dealer records. Move it to another region instead."
      );
    }

    await Promise.all([
      prisma.user.updateMany({
        where: { territoryId: req.params.id },
        data: { territoryId: null },
      }),
      prisma.target.updateMany({
        where: { territoryId: req.params.id },
        data: { territoryId: null },
      }),
      prisma.skuMonthlyVolume.updateMany({
        where: { territoryId: req.params.id },
        data: { territoryId: null },
      }),
      prisma.weeklySales.updateMany({
        where: { territoryId: req.params.id },
        data: { territoryId: null },
      }),
    ]);

    await prisma.territory.delete({ where: { id: req.params.id } });
    return res.status(204).send();
  })
);

regionsRouter.patch(
  "/:id",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const data = updateRegionSchema.parse(req.body);
    const region = await prisma.region.update({
      where: { id: req.params.id },
      data,
      include: { territories: { orderBy: { name: "asc" } } },
    });
    return res.json(region);
  })
);

regionsRouter.delete(
  "/:id",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const existing = await prisma.region.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!existing) {
      throw new HttpError(404, "Region not found");
    }

    const [terrCount, targetCount, skuCount, dealerCount, colCount, weeklyCount] =
      await Promise.all([
        prisma.territory.count({ where: { regionId: req.params.id } }),
        prisma.target.count({ where: { regionId: req.params.id } }),
        prisma.skuMonthlyVolume.count({ where: { regionId: req.params.id } }),
        prisma.dealerMonthlyPerformance.count({ where: { regionId: req.params.id } }),
        prisma.distributorCollectionMonthly.count({ where: { regionId: req.params.id } }),
        prisma.weeklySales.count({ where: { regionId: req.params.id } }),
      ]);

    if (
      terrCount > 0 ||
      targetCount > 0 ||
      skuCount > 0 ||
      dealerCount > 0 ||
      colCount > 0 ||
      weeklyCount > 0
    ) {
      throw new HttpError(
        409,
        "Cannot remove region while territories or historical performance records are still attached."
      );
    }

    await prisma.user.updateMany({
      where: { regionId: req.params.id },
      data: { regionId: null, territoryId: null },
    });
    await prisma.region.delete({ where: { id: req.params.id } });
    return res.status(204).send();
  })
);

regionsRouter.post(
  "/:regionId/territories",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const data = createTerritorySchema.parse(req.body);
    const territory = await prisma.territory.create({
      data: {
        name: data.name,
        regionId: req.params.regionId,
        externalId: data.externalId ?? null,
      },
    });
    return res.status(201).json(territory);
  })
);
