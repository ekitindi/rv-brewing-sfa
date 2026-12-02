import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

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

// Declare static /territories/:id before /:regionId/territories to avoid route ambiguity.
regionsRouter.patch(
  "/territories/:id",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const data = updateTerritorySchema.parse(req.body);
    const territory = await prisma.territory.update({
      where: { id: req.params.id },
      data,
    });
    return res.json(territory);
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
