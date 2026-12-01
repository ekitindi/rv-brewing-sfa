import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, requireAuth, requireRole } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

export const skusRouter = Router();
skusRouter.use(requireAuth);

const createSkuSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  code: z.string().trim().min(1).optional().nullable(),
  category: z.string().trim().min(1).optional().nullable(),
  uom: z.string().trim().min(1).default("box"),
  unitPrice: z.number().nonnegative("unitPrice must be non-negative"),
  active: z.boolean().default(true),
  externalId: z.string().trim().min(1).optional().nullable(),
});

const updateSkuSchema = z.object({
  name: z.string().trim().min(1).optional(),
  code: z.string().trim().min(1).optional().nullable(),
  category: z.string().trim().min(1).optional().nullable(),
  uom: z.string().trim().min(1).optional(),
  unitPrice: z.number().nonnegative().optional(),
  active: z.boolean().optional(),
  externalId: z.string().trim().min(1).optional().nullable(),
});

function formatSku(sku: {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  uom: string;
  unitPrice: Prisma.Decimal;
  active: boolean;
  externalId: string | null;
  erpSyncedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...sku,
    unitPrice: Number(sku.unitPrice),
  };
}

skusRouter.get(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const wantsInactive = req.query.includeInactive === "true";
    const canSeeInactive =
      req.user!.role === "admin" || req.user!.role === "national_manager";

    const skus = await prisma.sKU.findMany({
      where: wantsInactive && canSeeInactive ? {} : { active: true },
      orderBy: { name: "asc" },
    });

    return res.json(skus.map(formatSku));
  })
);

skusRouter.post(
  "/",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const data = createSkuSchema.parse(req.body);
    const sku = await prisma.sKU.create({
      data: {
        name: data.name,
        code: data.code ?? null,
        category: data.category ?? null,
        uom: data.uom,
        unitPrice: data.unitPrice,
        active: data.active,
        externalId: data.externalId ?? null,
      },
    });
    return res.status(201).json(formatSku(sku));
  })
);

skusRouter.patch(
  "/:id",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const data = updateSkuSchema.parse(req.body);
    const sku = await prisma.sKU.update({
      where: { id: req.params.id },
      data,
    });
    return res.json(formatSku(sku));
  })
);
