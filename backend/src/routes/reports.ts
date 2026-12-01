import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthedRequest } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

const achievementQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

// MTD/QTD achievement per rep — reproduces the core metric from the legacy
// monthly_report_proper.py, computed live from Postgres instead of a monthly file.
reportsRouter.get(
  "/achievement",
  asyncHandler(async (req: AuthedRequest, res) => {
    const query = achievementQuerySchema.parse(req.query);
    const now = new Date();
    const y = query.year ?? now.getFullYear();
    const m = query.month ?? now.getMonth() + 1;

    const { role, id, regionId } = req.user!;
    const scopeWhere =
      role === "rep"
        ? { repId: id }
        : role === "regional_manager"
        ? { regionId }
        : role === "national_manager" || role === "csuite" || role === "admin"
        ? {}
        : { repId: id };

    const targets = await prisma.target.findMany({
      where: { year: y, month: m, ...scopeWhere },
      include: { rep: true, region: true, territory: true },
    });

    const rows = targets.map((t) => {
      const salesTarget = Number(t.salesTarget);
      const salesActual = Number(t.salesActual);
      const collectionTarget = t.collectionTarget ? Number(t.collectionTarget) : null;
      const collectionActual = t.collectionActual ? Number(t.collectionActual) : 0;

      return {
        repName: t.rep?.name,
        region: t.region?.name,
        territory: t.territory?.name,
        salesTarget,
        salesActual,
        achievementPct: salesTarget > 0 ? salesActual / salesTarget : null,
        collectionRate:
          collectionTarget && collectionTarget > 0
            ? collectionActual / collectionTarget
            : null,
      };
    });

    return res.json({ year: y, month: m, rows });
  })
);

// Calls out to the Python reporting microservice (see docs/PROJECT_PLAN.md Phase 1
// item 5 / Phase 2 item 7) to generate the familiar Excel/PPTX exports on demand.
reportsRouter.get("/export/:format", (req: AuthedRequest, res) => {
  const { format } = req.params; // "xlsx" | "pptx"
  return res.status(501).json({
    error: `Export to ${format} not yet implemented — wire this to the Python reporting service`,
  });
});
