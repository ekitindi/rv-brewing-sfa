import crypto from "crypto";
import { Router } from "express";
import bcrypt from "bcrypt";
import jwt, { SignOptions } from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { env } from "../config/env";
import { AuthedRequest, requireAuth } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

export const authRouter = Router();

const loginSchema = z.object({
  phone: z.string().trim().min(1, "phone is required"),
  password: z.string().min(1, "password is required"),
});

const refreshSchema = z.object({
  refreshToken: z.string().trim().min(1, "refreshToken is required"),
});

const updateOwnProfileSchema = z.object({
  name: z.string().trim().min(1, "name cannot be empty").optional(),
  phone: z.string().trim().min(1, "phone cannot be empty").optional(),
  email: z.string().trim().email().optional().nullable(),
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(8, "newPassword must be at least 8 characters").optional(),
});

function hashRefreshToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function generateRefreshToken(): { raw: string; hash: string; expiresAt: Date } {
  const raw = crypto.randomBytes(48).toString("hex");
  const hash = hashRefreshToken(raw);
  const expiresAt = new Date(
    Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000
  );
  return { raw, hash, expiresAt };
}

function signAccessToken(user: {
  id: string;
  role: string;
  regionId: string | null;
  territoryId: string | null;
}): string {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      regionId: user.regionId ?? undefined,
      territoryId: user.territoryId ?? undefined,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"] }
  );
}

function formatSafeUser(user: {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: string;
  regionId: string | null;
  territoryId: string | null;
}) {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    regionId: user.regionId,
    territoryId: user.territoryId,
  };
}

// Login only — account creation is admin-only (see /users routes).
// Public self-signup is intentionally not exposed for a sales-data system.
authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { phone, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { phone } });
    if (!user || !user.active) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = signAccessToken(user);
    const refresh = generateRefreshToken();

    await prisma.refreshToken.create({
      data: {
        tokenHash: refresh.hash,
        userId: user.id,
        expiresAt: refresh.expiresAt,
      },
    });

    return res.json({
      token,
      refreshToken: refresh.raw,
      user: formatSafeUser(user),
    });
  })
);

authRouter.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const { refreshToken } = refreshSchema.parse(req.body);
    const tokenHash = hashRefreshToken(refreshToken);

    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !existing ||
      existing.revokedAt !== null ||
      existing.expiresAt <= new Date() ||
      !existing.user.active
    ) {
      return res.status(401).json({ error: "Invalid or expired refresh token" });
    }

    const nextRefresh = generateRefreshToken();
    const now = new Date();

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: now },
      }),
      prisma.refreshToken.create({
        data: {
          tokenHash: nextRefresh.hash,
          userId: existing.userId,
          expiresAt: nextRefresh.expiresAt,
        },
      }),
    ]);

    const token = signAccessToken(existing.user);

    return res.json({
      token,
      refreshToken: nextRefresh.raw,
      user: formatSafeUser(existing.user),
    });
  })
);

authRouter.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const { refreshToken } = refreshSchema.parse(req.body);
    const tokenHash = hashRefreshToken(refreshToken);

    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return res.status(204).send();
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        regionId: true,
        territoryId: true,
        region: { select: { id: true, name: true } },
        territory: { select: { id: true, name: true } },
        active: true,
        externalId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new HttpError(404, "User not found");
    }

    return res.json(user);
  })
);

authRouter.patch(
  "/me",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    const data = updateOwnProfileSchema.parse(req.body);

    const existing = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, passwordHash: true },
    });
    if (!existing) {
      throw new HttpError(404, "User not found");
    }

    let nextPasswordHash: string | undefined;
    if (data.newPassword !== undefined) {
      if (!data.currentPassword) {
        throw new HttpError(400, "currentPassword is required to set a new password");
      }
      const valid = await bcrypt.compare(data.currentPassword, existing.passwordHash);
      if (!valid) {
        throw new HttpError(400, "Current password is incorrect");
      }
      nextPasswordHash = await bcrypt.hash(data.newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(nextPasswordHash !== undefined ? { passwordHash: nextPasswordHash } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        regionId: true,
        territoryId: true,
        region: { select: { id: true, name: true } },
        territory: { select: { id: true, name: true } },
        active: true,
        externalId: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return res.json(updated);
  })
);
