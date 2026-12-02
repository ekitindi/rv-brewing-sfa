import { Router } from "express";
import { z } from "zod";
import {
  ExcelLiveSyncStatus,
  excelSyncEvents,
  getExcelSyncStatus,
  syncMasterExcelNow,
} from "../lib/excelWatcher";
import { importMasterPayload } from "../lib/masterImport";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { asyncHandler } from "../middleware/errorHandler";

export const importRouter = Router();
importRouter.use(requireAuth);

const legacyRowSchema = z.record(z.string(), z.unknown());

const legacyImportSchema = z.object({
  repData: z.array(legacyRowSchema).min(1, "repData must contain at least one row"),
  skuData: z.array(legacyRowSchema).optional(),
  dealerData: z.array(legacyRowSchema).optional(),
  collectionsData: z.array(legacyRowSchema).optional(),
  weeklySalesData: z.array(legacyRowSchema).optional(),
  reconcile: z.boolean().optional().default(false),
});

// Live auto-sync status accessible to all authenticated dashboard roles.
importRouter.get("/live-status", (_req, res) => {
  return res.json(getExcelSyncStatus());
});

// Server-Sent Events stream pushing real-time Excel sync updates to all open dashboards.
importRouter.get("/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }

  const sendStatus = (status: ExcelLiveSyncStatus) => {
    res.write(`event: status\ndata: ${JSON.stringify(status)}\n\n`);
  };

  sendStatus(getExcelSyncStatus());

  const onStatus = (status: ExcelLiveSyncStatus) => {
    sendStatus(status);
  };
  excelSyncEvents.on("status", onStatus);

  const keepalive = setInterval(() => {
    res.write(": keepalive\n\n");
  }, 25_000);

  req.on("close", () => {
    clearInterval(keepalive);
    excelSyncEvents.off("status", onStatus);
    res.end();
  });
});

importRouter.get(
  "/sync-status",
  requireRole("admin", "national_manager"),
  asyncHandler(async (_req, res) => {
    const live = getExcelSyncStatus();

    const [
      regions,
      territories,
      reps,
      skus,
      distributors,
      targets,
      skuMonthlyVolumes,
      dealerPerformances,
      distributorCollections,
      weeklySales,
    ] = await Promise.all([
      prisma.region.count(),
      prisma.territory.count(),
      prisma.user.count({ where: { role: "rep" } }),
      prisma.sKU.count(),
      prisma.outlet.count({ where: { outletType: "distributor" } }),
      prisma.target.count(),
      prisma.skuMonthlyVolume.count(),
      prisma.dealerMonthlyPerformance.count(),
      prisma.distributorCollectionMonthly.count(),
      prisma.weeklySales.count(),
    ]);

    return res.json({
      masterExcelPath: live.masterExcelPath,
      exists: live.exists,
      lastModified: live.lastFileModified,
      autoSyncEnabled: live.autoSyncEnabled,
      watching: live.watching,
      syncing: live.syncing,
      version: live.version,
      lastSyncedAt: live.lastSyncedAt,
      lastTrigger: live.lastTrigger,
      lastError: live.lastError,
      counts: {
        regions,
        territories,
        reps,
        skus,
        distributors,
        targets,
        skuMonthlyVolumes,
        dealerPerformances,
        distributorCollections,
        weeklySales,
      },
    });
  })
);

importRouter.post(
  "/sync-master-excel",
  requireRole("admin", "national_manager"),
  asyncHandler(async (_req, res) => {
    const result = await syncMasterExcelNow("manual", { force: true });
    return res.status(200).json(result);
  })
);

// Imports historical sheets from scripts/import_legacy_excel.py or scripts/sync_master_excel.py.
importRouter.post(
  "/legacy-data",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const { reconcile, ...importData } = legacyImportSchema.parse(req.body);
    const result = await importMasterPayload(importData, { reconcile });
    return res.status(201).json(result);
  })
);
