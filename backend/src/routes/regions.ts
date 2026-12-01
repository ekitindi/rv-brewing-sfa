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

const createTerritorySchema = z.object({
  name: z.string().trim().min(1, "name is required"),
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
      },
    });
    return res.json(regions);
  })
);

regionsRouter.post(
  "/",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const data = createRegionSchema.parse(req.body);
    const region = await prisma.region.create({
      data: {
        name: data.name,
        externalId: data.externalId ?? null,
      },
      include: { territories: true },
    });
    return res.status(201).json(region);
  })
);

regionsRouter.post(
  "/:regionId/territories",
  requireRole("admin"),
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
