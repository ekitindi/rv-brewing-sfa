import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { env } from "../config/env";
import { asyncHandler } from "../middleware/errorHandler";

export const authRouter = Router();

const loginSchema = z.object({
  phone: z.string().trim().min(1, "phone is required"),
  password: z.string().min(1, "password is required"),
});

// Login only — account creation is admin-only (see /users routes, Phase 1 item 4).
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

    const token = jwt.sign(
      {
        id: user.id,
        role: user.role,
        regionId: user.regionId ?? undefined,
        territoryId: user.territoryId ?? undefined,
      },
      env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    return res.json({
      token,
      user: { id: user.id, name: user.name, role: user.role },
    });
  })
);
