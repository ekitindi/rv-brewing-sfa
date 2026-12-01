import { Router } from "express";
import { OutletType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

export const outletsRouter = Router();
outletsRouter.use(requireAuth);

const createOutletSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  ownerContactName: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  outletType: z.nativeEnum(OutletType).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  territoryId: z.string().uuid("territoryId must be a valid UUID"),
  assignedRepId: z.string().uuid().optional(),
  parentOutletId: z.string().uuid().optional(),
  creditLimit: z.number().nonnegative().optional(),
});

// List outlets — reps see only their assigned outlets; managers see their region/territory.
outletsRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const { role, id, territoryId, regionId } = req.user!;
    const where =
      role === "rep"
        ? { assignedRepId: id }
        : role === "regional_manager"
        ? { territory: { regionId } }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { territoryId };

    const outlets = await prisma.outlet.findMany({ where, orderBy: { name: "asc" } });
    return res.json(outlets);
  })
);

outletsRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = createOutletSchema.parse(req.body);
    const outlet = await prisma.outlet.create({
      data: {
        name: data.name,
        ownerContactName: data.ownerContactName,
        phone: data.phone,
        outletType: data.outletType,
        latitude: data.latitude,
        longitude: data.longitude,
        territoryId: data.territoryId,
        parentOutletId: data.parentOutletId,
        creditLimit: data.creditLimit,
        assignedRepId: req.user!.role === "rep" ? req.user!.id : data.assignedRepId,
      },
    });
    return res.status(201).json(outlet);
  })
);

outletsRouter.get(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res) => {
    const outlet = await prisma.outlet.findUnique({
      where: { id: req.params.id },
      include: { territory: true },
    });
    if (!outlet) {
      throw new HttpError(404, "Outlet not found");
    }

    const { role, id, regionId, territoryId } = req.user!;
    const allowed =
      role === "national_manager" ||
      role === "csuite" ||
      role === "admin" ||
      (role === "rep" && outlet.assignedRepId === id) ||
      (role === "regional_manager" && outlet.territory.regionId === regionId) ||
      (territoryId !== undefined && outlet.territoryId === territoryId);

    if (!allowed) {
      throw new HttpError(403, "Insufficient permissions");
    }

    return res.json(outlet);
  })
);
