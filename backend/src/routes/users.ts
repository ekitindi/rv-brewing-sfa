import { Router } from "express";
import bcrypt from "bcrypt";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, requireAuth, requireRole } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

export const usersRouter = Router();
usersRouter.use(requireAuth);

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  phone: true,
  email: true,
  role: true,
  externalId: true,
  regionId: true,
  territoryId: true,
  active: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

const listUsersQuerySchema = z.object({
  role: z.nativeEnum(Role).optional(),
  active: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

const createUserSchema = z.object({
  name: z.string().trim().min(1, "name is required"),
  phone: z.string().trim().min(1, "phone is required"),
  email: z.string().trim().email().optional().nullable(),
  password: z.string().min(8, "password must be at least 8 characters"),
  role: z.nativeEnum(Role),
  regionId: z.string().uuid().optional().nullable(),
  territoryId: z.string().uuid().optional().nullable(),
  externalId: z.string().trim().min(1).optional().nullable(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(1).optional(),
  phone: z.string().trim().min(1).optional(),
  email: z.string().trim().email().optional().nullable(),
  password: z.string().min(8).optional(),
  role: z.nativeEnum(Role).optional(),
  regionId: z.string().uuid().optional().nullable(),
  territoryId: z.string().uuid().optional().nullable(),
  externalId: z.string().trim().min(1).optional().nullable(),
  active: z.boolean().optional(),
});

usersRouter.get(
  "/",
  requireRole("admin", "national_manager", "csuite", "regional_manager"),
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = listUsersQuerySchema.parse(req.query);
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.active !== undefined ? { active: query.active } : {}),
      ...(req.user!.role === "regional_manager"
        ? { regionId: req.user!.regionId ?? "__none__" }
        : {}),
    };

    const users = await prisma.user.findMany({
      where,
      select: SAFE_USER_SELECT,
      orderBy: { name: "asc" },
    });

    return res.json(users);
  })
);

usersRouter.post(
  "/",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const data = createUserSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email ?? null,
        passwordHash,
        role: data.role,
        regionId: data.regionId ?? null,
        territoryId: data.territoryId ?? null,
        externalId: data.externalId ?? null,
      },
      select: SAFE_USER_SELECT,
    });

    return res.status(201).json(user);
  })
);

usersRouter.patch(
  "/:id",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const data = updateUserSchema.parse(req.body);
    const updateData: Prisma.UserUncheckedUpdateInput = {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.email !== undefined ? { email: data.email } : {}),
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.regionId !== undefined ? { regionId: data.regionId } : {}),
      ...(data.territoryId !== undefined ? { territoryId: data.territoryId } : {}),
      ...(data.externalId !== undefined ? { externalId: data.externalId } : {}),
      ...(data.active !== undefined ? { active: data.active } : {}),
      ...(data.password !== undefined
        ? { passwordHash: await bcrypt.hash(data.password, 10) }
        : {}),
    };

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: updateData,
      select: SAFE_USER_SELECT,
    });

    return res.json(user);
  })
);

usersRouter.delete(
  "/:id",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { active: false },
      select: { id: true, active: true },
    });

    return res.json(user);
  })
);
