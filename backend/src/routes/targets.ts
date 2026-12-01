import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, requireAuth, requireRole } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

export const targetsRouter = Router();
targetsRouter.use(requireAuth);

const listTargetsQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  repId: z.string().uuid().optional(),
  regionId: z.string().uuid().optional(),
  territoryId: z.string().uuid().optional(),
});

const createTargetSchema = z.object({
  repId: z.string().uuid().optional().nullable(),
  regionId: z.string().uuid().optional().nullable(),
  territoryId: z.string().uuid().optional().nullable(),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  salesTarget: z.number().nonnegative(),
  salesActual: z.number().nonnegative().default(0),
  collectionTarget: z.number().nonnegative().optional().nullable(),
  collectionActual: z.number().nonnegative().default(0),
});

const updateTargetSchema = z.object({
  salesTarget: z.number().nonnegative().optional(),
  salesActual: z.number().nonnegative().optional(),
  collectionTarget: z.number().nonnegative().optional().nullable(),
  collectionActual: z.number().nonnegative().optional(),
  regionId: z.string().uuid().optional().nullable(),
  territoryId: z.string().uuid().optional().nullable(),
});

function formatTarget(t: {
  id: string;
  repId: string | null;
  regionId: string | null;
  territoryId: string | null;
  year: number;
  month: number;
  salesTarget: Prisma.Decimal;
  salesActual: Prisma.Decimal;
  collectionTarget: Prisma.Decimal | null;
  collectionActual: Prisma.Decimal | null;
  createdAt: Date;
  updatedAt: Date;
  rep?: { id: string; name: string } | null;
  region?: { id: string; name: string } | null;
  territory?: { id: string; name: string } | null;
}) {
  return {
    ...t,
    salesTarget: Number(t.salesTarget),
    salesActual: Number(t.salesActual),
    collectionTarget: t.collectionTarget !== null ? Number(t.collectionTarget) : null,
    collectionActual: t.collectionActual !== null ? Number(t.collectionActual) : null,
  };
}

targetsRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = listTargetsQuerySchema.parse(req.query);
    const { role, id, regionId } = req.user!;

    const scopeWhere: Prisma.TargetWhereInput =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { regionId: regionId ?? "__none__" }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { repId: id };

    const where: Prisma.TargetWhereInput = {
      ...scopeWhere,
      ...(query.year !== undefined ? { year: query.year } : {}),
      ...(query.month !== undefined ? { month: query.month } : {}),
      ...(query.repId && role !== "rep" ? { repId: query.repId } : {}),
      ...(query.regionId && role !== "rep" && role !== "regional_manager"
        ? { regionId: query.regionId }
        : {}),
      ...(query.territoryId ? { territoryId: query.territoryId } : {}),
    };

    const targets = await prisma.target.findMany({
      where,
      include: {
        rep: { select: { id: true, name: true } },
        region: { select: { id: true, name: true } },
        territory: { select: { id: true, name: true } },
      },
      orderBy: [{ year: "desc" }, { month: "desc" }],
    });

    return res.json(targets.map(formatTarget));
  })
);

targetsRouter.post(
  "/",
  requireRole("admin", "national_manager", "regional_manager"),
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = createTargetSchema.parse(req.body);

    if (req.user!.role === "regional_manager") {
      if (!req.user!.regionId || data.regionId !== req.user!.regionId) {
        throw new HttpError(403, "Regional managers can only set targets for their own region");
      }
    }

    const target = data.repId
      ? await prisma.target.upsert({
          where: {
            repId_year_month: {
              repId: data.repId,
              year: data.year,
              month: data.month,
            },
          },
          update: {
            regionId: data.regionId ?? null,
            territoryId: data.territoryId ?? null,
            salesTarget: data.salesTarget,
            salesActual: data.salesActual,
            collectionTarget: data.collectionTarget ?? null,
            collectionActual: data.collectionActual,
          },
          create: {
            repId: data.repId,
            regionId: data.regionId ?? null,
            territoryId: data.territoryId ?? null,
            year: data.year,
            month: data.month,
            salesTarget: data.salesTarget,
            salesActual: data.salesActual,
            collectionTarget: data.collectionTarget ?? null,
            collectionActual: data.collectionActual,
          },
          include: {
            rep: { select: { id: true, name: true } },
            region: { select: { id: true, name: true } },
            territory: { select: { id: true, name: true } },
          },
        })
      : await prisma.target.create({
          data: {
            repId: null,
            regionId: data.regionId ?? null,
            territoryId: data.territoryId ?? null,
            year: data.year,
            month: data.month,
            salesTarget: data.salesTarget,
            salesActual: data.salesActual,
            collectionTarget: data.collectionTarget ?? null,
            collectionActual: data.collectionActual,
          },
          include: {
            rep: { select: { id: true, name: true } },
            region: { select: { id: true, name: true } },
            territory: { select: { id: true, name: true } },
          },
        });

    return res.status(201).json(formatTarget(target));
  })
);

targetsRouter.patch(
  "/:id",
  requireRole("admin", "national_manager", "regional_manager"),
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = updateTargetSchema.parse(req.body);
    const existing = await prisma.target.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      throw new HttpError(404, "Target not found");
    }

    if (req.user!.role === "regional_manager") {
      if (!req.user!.regionId || existing.regionId !== req.user!.regionId) {
        throw new HttpError(403, "Regional managers can only update targets in their own region");
      }
      if (data.regionId !== undefined && data.regionId !== req.user!.regionId) {
        throw new HttpError(403, "Regional managers cannot reassign targets to another region");
      }
    }

    const updated = await prisma.target.update({
      where: { id: req.params.id },
      data,
      include: {
        rep: { select: { id: true, name: true } },
        region: { select: { id: true, name: true } },
        territory: { select: { id: true, name: true } },
      },
    });

    return res.json(formatTarget(updated));
  })
);

targetsRouter.delete(
  "/:id",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    await prisma.target.delete({ where: { id: req.params.id } });
    return res.status(204).send();
  })
);
