import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { importMasterPayload, MasterImportPayload } from "../lib/masterImport";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../middleware/auth";
import { asyncHandler, HttpError } from "../middleware/errorHandler";

const execFileAsync = promisify(execFile);

export const importRouter = Router();
importRouter.use(requireAuth);

const legacyRowSchema = z.record(z.string(), z.unknown());

const legacyImportSchema = z.object({
  repData: z.array(legacyRowSchema).min(1, "repData must contain at least one row"),
  skuData: z.array(legacyRowSchema).optional().default([]),
  dealerData: z.array(legacyRowSchema).optional().default([]),
  collectionsData: z.array(legacyRowSchema).optional().default([]),
  weeklySalesData: z.array(legacyRowSchema).optional().default([]),
});

function resolveSyncScriptPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "../scripts/sync_master_excel.py"),
    path.resolve(process.cwd(), "scripts/sync_master_excel.py"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

importRouter.get(
  "/sync-status",
  requireRole("admin", "national_manager"),
  asyncHandler(async (_req, res) => {
    const excelPath = env.reports.masterExcelPath;
    const exists = Boolean(excelPath && fs.existsSync(excelPath));
    const stat = exists ? fs.statSync(excelPath) : null;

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
      masterExcelPath: excelPath || null,
      exists,
      lastModified: stat ? stat.mtime.toISOString() : null,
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
    const excelPath = env.reports.masterExcelPath;
    if (!excelPath || !fs.existsSync(excelPath)) {
      throw new HttpError(
        503,
        `Master Excel file not found at configured MASTER_EXCEL_PATH (${excelPath || "unset"})`
      );
    }

    const scriptPath = resolveSyncScriptPath();
    if (!fs.existsSync(scriptPath)) {
      throw new HttpError(500, `Sync script not found: ${scriptPath}`);
    }

    const { stdout } = await execFileAsync(
      env.reports.pythonBin,
      [scriptPath, "--file", excelPath, "--json-stdout"],
      { maxBuffer: 50 * 1024 * 1024, timeout: 60_000 }
    );

    const parsed = JSON.parse(stdout) as MasterImportPayload;
    const result = await importMasterPayload(parsed);

    return res.status(200).json({
      syncedAt: new Date().toISOString(),
      sourceFile: excelPath,
      ...result,
    });
  })
);

// Imports historical sheets from scripts/import_legacy_excel.py or scripts/sync_master_excel.py.
importRouter.post(
  "/legacy-data",
  requireRole("admin", "national_manager"),
  asyncHandler(async (req, res) => {
    const payload = legacyImportSchema.parse(req.body);
    const result = await importMasterPayload(payload);
    return res.status(201).json(result);
  })
);
