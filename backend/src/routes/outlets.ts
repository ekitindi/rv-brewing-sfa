import { Router } from "express";
import { OutletStatus, OutletType, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { haversineDistanceKm } from "../lib/reportMath";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

export const outletsRouter = Router();
outletsRouter.use(requireAuth);

const listOutletsQuerySchema = z.object({
  status: z.nativeEnum(OutletStatus).optional(),
  outletType: z.nativeEnum(OutletType).optional(),
  territoryId: z.string().uuid().optional(),
  search: z.string().trim().min(1).optional(),
});

const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().positive().max(100).default(5),
});

const createOutletSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  ownerContactName: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  outletType: z.nativeEnum(OutletType).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  territoryId: z.string().uuid("territoryId must be a valid UUID").optional(),
  assignedRepId: z.string().uuid().optional(),
  parentOutletId: z.string().uuid().optional(),
  creditLimit: z.number().nonnegative().optional(),
  externalId: z.string().trim().min(1).optional(),
  deviceId: z.string().trim().min(1).optional(),
});

const updateOutletSchema = z.object({
  name: z.string().trim().min(1).optional(),
  ownerContactName: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  outletType: z.nativeEnum(OutletType).optional(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  territoryId: z.string().uuid().optional(),
  assignedRepId: z.string().uuid().optional().nullable(),
  parentOutletId: z.string().uuid().optional().nullable(),
  creditLimit: z.number().nonnegative().optional().nullable(),
  status: z.nativeEnum(OutletStatus).optional(),
  expectedUpdatedAt: z.string().datetime().optional(),
  deviceId: z.string().trim().min(1).optional(),
});

export function formatOutlet<
  T extends {
    latitude: Prisma.Decimal | number | string | null;
    longitude: Prisma.Decimal | number | string | null;
    creditLimit?: Prisma.Decimal | number | string | null;
  },
>(outlet: T) {
  return {
    ...outlet,
    latitude:
      outlet.latitude !== null && outlet.latitude !== undefined
        ? Number(outlet.latitude)
        : null,
    longitude:
      outlet.longitude !== null && outlet.longitude !== undefined
        ? Number(outlet.longitude)
        : null,
    ...(outlet.creditLimit !== undefined
      ? {
          creditLimit:
            outlet.creditLimit !== null ? Number(outlet.creditLimit) : null,
        }
      : {}),
  };
}

function buildOutletScopeWhere(
  user: NonNullable<AuthedRequest["user"]>
): Prisma.OutletWhereInput {
  const { role, id, territoryId, regionId } = user;
  if (role === "rep") return { assignedRepId: id };
  if (role === "regional_manager") {
    return { territory: { regionId: regionId ?? "__none__" } };
  }
  if (role === "national_manager" || role === "csuite" || role === "admin") {
    return {};
  }
  return { territoryId: territoryId ?? "__none__" };
}

function canAccessOutlet(
  user: NonNullable<AuthedRequest["user"]>,
  outlet: {
    assignedRepId: string | null;
    territoryId: string;
    territory: { regionId: string };
  }
): boolean {
  const { role, id, regionId, territoryId } = user;
  return (
    role === "national_manager" ||
    role === "csuite" ||
    role === "admin" ||
    (role === "rep" && outlet.assignedRepId === id) ||
    (role === "regional_manager" && outlet.territory.regionId === regionId) ||
    (territoryId !== undefined && outlet.territoryId === territoryId)
  );
}

// List outlets — reps see only their assigned outlets; managers see their region/territory.
outletsRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = listOutletsQuerySchema.parse(req.query);
    const scopeWhere = buildOutletScopeWhere(req.user!);

    const where: Prisma.OutletWhereInput = {
      ...scopeWhere,
      ...(query.status ? { status: query.status } : {}),
      ...(query.outletType ? { outletType: query.outletType } : {}),
      ...(query.territoryId ? { territoryId: query.territoryId } : {}),
      ...(query.search
        ? { name: { contains: query.search, mode: "insensitive" } }
        : {}),
    };

    const outlets = await prisma.outlet.findMany({
      where,
      orderBy: { name: "asc" },
    });
    return res.json(outlets.map(formatOutlet));
  })
);

// Geo-search nearby outlets using WGS84 Haversine distance.
outletsRouter.get(
  "/nearby",
  asyncHandler(async (req: AuthedRequest, res) => {
    const { lat, lng, radiusKm } = nearbyQuerySchema.parse(req.query);
    const scopeWhere = buildOutletScopeWhere(req.user!);

    const candidates = await prisma.outlet.findMany({
      where: {
        ...scopeWhere,
        latitude: { not: null },
        longitude: { not: null },
        status: "active",
      },
    });

    const nearby = candidates
      .map((outlet) => {
        const distanceKm = haversineDistanceKm(
          lat,
          lng,
          Number(outlet.latitude),
          Number(outlet.longitude)
        );
        return {
          ...formatOutlet(outlet),
          distanceKm: Number(distanceKm.toFixed(3)),
        };
      })
      .filter((o) => o.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return res.json(nearby);
  })
);

outletsRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = createOutletSchema.parse(req.body);
    const territoryId = data.territoryId ?? req.user!.territoryId;
    if (!territoryId) {
      throw new HttpError(400, "territoryId is required");
    }

    const deviceId = data.deviceId ?? req.header("x-device-id") ?? undefined;

    if (data.externalId) {
      const existing = await prisma.outlet.findUnique({
        where: { externalId: data.externalId },
      });
      if (existing) {
        return res.status(200).json({
          ...formatOutlet(existing),
          deduplicated: true,
        });
      }
    }

    const outlet = await prisma.outlet.create({
      data: {
        name: data.name,
        ownerContactName: data.ownerContactName,
        phone: data.phone,
        outletType: data.outletType,
        latitude: data.latitude,
        longitude: data.longitude,
        territoryId,
        parentOutletId: data.parentOutletId,
        creditLimit: data.creditLimit,
        assignedRepId: req.user!.role === "rep" ? req.user!.id : data.assignedRepId,
        ...(data.externalId ? { externalId: data.externalId } : {}),
      },
    });

    if (deviceId) {
      await prisma.syncLog.create({
        data: {
          deviceId,
          userId: req.user!.id,
          entityType: "Outlet",
          entityId: outlet.id,
          status: "synced",
        },
      });
    }

    return res.status(201).json(formatOutlet(outlet));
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

    if (!canAccessOutlet(req.user!, outlet)) {
      throw new HttpError(403, "Insufficient permissions");
    }

    return res.json(formatOutlet(outlet));
  })
);

outletsRouter.patch(
  "/:id",
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = updateOutletSchema.parse(req.body);
    const existing = await prisma.outlet.findUnique({
      where: { id: req.params.id },
      include: { territory: true },
    });
    if (!existing) {
      throw new HttpError(404, "Outlet not found");
    }

    if (!canAccessOutlet(req.user!, existing)) {
      throw new HttpError(403, "Insufficient permissions");
    }

    const deviceId = data.deviceId ?? req.header("x-device-id") ?? undefined;
    const hasConflict = Boolean(
      data.expectedUpdatedAt &&
        existing.updatedAt &&
        existing.updatedAt.getTime() >
          new Date(data.expectedUpdatedAt).getTime() + 1000
    );

    const updateData: Prisma.OutletUncheckedUpdateInput = {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.ownerContactName !== undefined
        ? { ownerContactName: data.ownerContactName }
        : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.outletType !== undefined ? { outletType: data.outletType } : {}),
      ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
      ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
      ...(data.territoryId !== undefined ? { territoryId: data.territoryId } : {}),
      ...(data.parentOutletId !== undefined
        ? { parentOutletId: data.parentOutletId }
        : {}),
      ...(data.creditLimit !== undefined ? { creditLimit: data.creditLimit } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(req.user!.role !== "rep" && data.assignedRepId !== undefined
        ? { assignedRepId: data.assignedRepId }
        : {}),
    };

    const updated = await prisma.outlet.update({
      where: { id: req.params.id },
      data: updateData,
    });

    if (deviceId || hasConflict) {
      await prisma.syncLog.create({
        data: {
          deviceId: deviceId ?? "mobile-app",
          userId: req.user!.id,
          entityType: "Outlet",
          entityId: updated.id,
          status: hasConflict ? "conflict" : "synced",
        },
      });
    }

    return res.json({
      ...formatOutlet(updated),
      conflict: hasConflict,
      ...(hasConflict && existing.updatedAt
        ? { serverPreviousUpdatedAt: existing.updatedAt.toISOString() }
        : {}),
    });
  })
);
