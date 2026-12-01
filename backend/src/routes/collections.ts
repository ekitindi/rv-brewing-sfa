import { Router } from "express";
import { PaymentMethod } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

export const collectionsRouter = Router();
collectionsRouter.use(requireAuth);

const createCollectionSchema = z.object({
  outletId: z.string().uuid().optional(),
  distributorId: z.string().uuid().optional(),
  amount: z.number().positive("amount must be positive"),
  currency: z.string().trim().min(3).max(3).default("KES"),
  paymentMethod: z.nativeEnum(PaymentMethod),
  collectionDatetime: z.string().datetime().optional(),
  referenceNumber: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

collectionsRouter.post(
  "/",
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = createCollectionSchema.parse(req.body);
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
      },
    });
    return res.status(201).json(collection);
  })
);

// Aggregate collection rate — same threshold logic as the legacy script's
// Collections Action Plan slide (see docs/DATA_DICTIONARY.md).
collectionsRouter.get(
  "/summary",
  asyncHandler(async (req: AuthedRequest, res) => {
    const { role, id, regionId } = req.user!;
    const where =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { rep: { regionId } }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { repId: id };

    const collections = await prisma.collection.findMany({ where });
    const total = collections.reduce((sum, c) => sum + Number(c.amount), 0);
    return res.json({ totalCollected: total, count: collections.length });
  })
);
