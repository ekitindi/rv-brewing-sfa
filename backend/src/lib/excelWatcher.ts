import { execFile } from "child_process";
import crypto from "crypto";
import { EventEmitter } from "events";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import { env } from "../config/env";
import {
  importMasterPayload,
  MasterImportPayload,
  MasterImportSummary,
} from "./masterImport";
import { HttpError } from "../middleware/errorHandler";

const execFileAsync = promisify(execFile);

export type SyncTrigger = "startup" | "watch" | "manual";

export interface ExcelLiveSyncStatus {
  autoSyncEnabled: boolean;
  watching: boolean;
  syncing: boolean;
  version: number;
  masterExcelPath: string | null;
  exists: boolean;
  lastFileModified: string | null;
  lastSyncedAt: string | null;
  lastTrigger: SyncTrigger | null;
  lastError: string | null;
  lastSummary: MasterImportSummary | null;
}

export type SyncMasterExcelResult = MasterImportSummary & {
  syncedAt: string;
  sourceFile: string;
  skipped?: boolean;
  version: number;
};

export const excelSyncEvents = new EventEmitter();
excelSyncEvents.setMaxListeners(100);

const EMPTY_SUMMARY: MasterImportSummary = {
  regionsCreated: 0,
  territoriesCreated: 0,
  repsCreated: 0,
  targetsImported: 0,
  skuVolumesImported: 0,
  dealerPerformancesImported: 0,
  collectionsImported: 0,
  weeklySalesImported: 0,
};

let watching = false;
let syncing = false;
let version = 0;
let lastSyncedHash: string | null = null;
let lastSyncedAt: string | null = null;
let lastFileModified: string | null = null;
let lastTrigger: SyncTrigger | null = null;
let lastError: string | null = null;
let lastSummary: MasterImportSummary | null = null;
let lastSeenStatKey: string | null = null;

let inFlightSync: Promise<SyncMasterExcelResult> | null = null;
let pendingWatchResync = false;
let debounceTimer: NodeJS.Timeout | null = null;
let pollTimer: NodeJS.Timeout | null = null;
let dirWatcher: fs.FSWatcher | null = null;

export function resolveSyncScriptPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "../scripts/sync_master_excel.py"),
    path.resolve(process.cwd(), "scripts/sync_master_excel.py"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function readFilePresence(excelPath: string): {
  exists: boolean;
  mtimeIso: string | null;
} {
  if (!excelPath) return { exists: false, mtimeIso: null };
  try {
    if (!fs.existsSync(excelPath)) {
      return { exists: false, mtimeIso: null };
    }
    const stat = fs.statSync(excelPath);
    return { exists: true, mtimeIso: stat.mtime.toISOString() };
  } catch {
    return { exists: false, mtimeIso: null };
  }
}

export function getExcelSyncStatus(): ExcelLiveSyncStatus {
  const excelPath = env.reports.masterExcelPath;
  const presence = readFilePresence(excelPath);
  return {
    autoSyncEnabled: env.reports.watchExcel && Boolean(excelPath),
    watching,
    syncing,
    version,
    masterExcelPath: excelPath || null,
    exists: presence.exists,
    lastFileModified: presence.mtimeIso ?? lastFileModified,
    lastSyncedAt,
    lastTrigger,
    lastError,
    lastSummary,
  };
}

function emitStatus(): void {
  excelSyncEvents.emit("status", getExcelSyncStatus());
}

async function computeFileHash(filePath: string): Promise<string> {
  const buf = await fs.promises.readFile(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runPythonParse(
  scriptPath: string,
  excelPath: string,
  retryOnWatch: boolean
): Promise<MasterImportPayload> {
  const execOpts = { maxBuffer: 50 * 1024 * 1024, timeout: 60_000 };
  try {
    const { stdout } = await execFileAsync(
      env.reports.pythonBin,
      [scriptPath, "--file", excelPath, "--json-stdout"],
      execOpts
    );
    return JSON.parse(stdout) as MasterImportPayload;
  } catch (err) {
    if (!retryOnWatch) throw err;
    await sleep(2000);
    const { stdout } = await execFileAsync(
      env.reports.pythonBin,
      [scriptPath, "--file", excelPath, "--json-stdout"],
      execOpts
    );
    return JSON.parse(stdout) as MasterImportPayload;
  }
}

async function executeSync(
  trigger: SyncTrigger,
  force: boolean
): Promise<SyncMasterExcelResult> {
  const excelPath = env.reports.masterExcelPath;
  if (!excelPath || !fs.existsSync(excelPath)) {
    const err = new HttpError(
      503,
      `Master Excel file not found at configured MASTER_EXCEL_PATH (${excelPath || "unset"})`
    );
    lastError = err.message;
    emitStatus();
    if (trigger === "manual") throw err;
    console.warn(`[excelWatcher] ${err.message}`);
    return {
      ...(lastSummary ?? EMPTY_SUMMARY),
      syncedAt: lastSyncedAt ?? new Date().toISOString(),
      sourceFile: excelPath || "",
      skipped: true,
      version,
    };
  }

  const scriptPath = resolveSyncScriptPath();
  if (!fs.existsSync(scriptPath)) {
    const err = new HttpError(500, `Sync script not found: ${scriptPath}`);
    lastError = err.message;
    emitStatus();
    if (trigger === "manual") throw err;
    console.error(`[excelWatcher] ${err.message}`);
    return {
      ...(lastSummary ?? EMPTY_SUMMARY),
      syncedAt: lastSyncedAt ?? new Date().toISOString(),
      sourceFile: excelPath,
      skipped: true,
      version,
    };
  }

  let fileHash: string | null = null;
  try {
    fileHash = await computeFileHash(excelPath);
    const stat = await fs.promises.stat(excelPath);
    lastSeenStatKey = `${stat.mtimeMs}:${stat.size}`;
    lastFileModified = stat.mtime.toISOString();
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to read workbook";
    lastError = msg;
    emitStatus();
    if (trigger === "manual") throw err;
    console.warn(`[excelWatcher] ${msg}`);
    return {
      ...(lastSummary ?? EMPTY_SUMMARY),
      syncedAt: lastSyncedAt ?? new Date().toISOString(),
      sourceFile: excelPath,
      skipped: true,
      version,
    };
  }

  if (!force && fileHash && fileHash === lastSyncedHash) {
    return {
      ...(lastSummary ?? EMPTY_SUMMARY),
      syncedAt: lastSyncedAt ?? new Date().toISOString(),
      sourceFile: excelPath,
      skipped: true,
      version,
    };
  }

  syncing = true;
  lastError = null;
  emitStatus();

  const startedAt = Date.now();
  try {
    const parsed = await runPythonParse(
      scriptPath,
      excelPath,
      trigger === "watch"
    );
    const result = await importMasterPayload(parsed, { reconcile: true });

    // Re-compute or store the hash of the file we just parsed.
    lastSyncedHash = fileHash;
    lastSyncedAt = new Date().toISOString();
    lastTrigger = trigger;
    lastError = null;
    lastSummary = result;
    version += 1;

    const durationMs = Date.now() - startedAt;
    console.log(
      `[excelWatcher] Synced (${trigger}) v${version} in ${durationMs}ms: ` +
        `${result.targetsImported} targets, ${result.skuVolumesImported} SKUs, ` +
        `${result.dealerPerformancesImported} dealers, ${result.collectionsImported} collections`
    );

    return {
      syncedAt: lastSyncedAt,
      sourceFile: excelPath,
      version,
      ...result,
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to sync Master Excel";
    lastError = msg;
    lastTrigger = trigger;
    console.error(`[excelWatcher] Sync (${trigger}) failed:`, msg);
    if (trigger === "manual") {
      throw err;
    }
    return {
      ...(lastSummary ?? EMPTY_SUMMARY),
      syncedAt: lastSyncedAt ?? new Date().toISOString(),
      sourceFile: excelPath,
      skipped: true,
      version,
    };
  } finally {
    syncing = false;
    emitStatus();
  }
}

export async function syncMasterExcelNow(
  trigger: SyncTrigger,
  options?: { force?: boolean }
): Promise<SyncMasterExcelResult> {
  const force = Boolean(options?.force);

  if (inFlightSync) {
    if (trigger === "watch") {
      pendingWatchResync = true;
      return inFlightSync;
    }
    try {
      await inFlightSync;
    } catch {
      // Previous manual error was handled by its caller; proceed with fresh attempt.
    }
  }

  const runPromise = (async () => {
    const primary = await executeSync(trigger, force);
    while (pendingWatchResync) {
      pendingWatchResync = false;
      await executeSync("watch", false);
    }
    return primary;
  })();

  inFlightSync = runPromise;
  try {
    return await runPromise;
  } finally {
    if (inFlightSync === runPromise) {
      inFlightSync = null;
    }
  }
}

function scheduleWatchSync(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void syncMasterExcelNow("watch", { force: false });
  }, env.reports.watchDebounceMs);
  if (typeof debounceTimer.unref === "function") {
    debounceTimer.unref();
  }
}

async function pollFileStat(): Promise<void> {
  const excelPath = env.reports.masterExcelPath;
  if (!excelPath) return;
  try {
    const stat = await fs.promises.stat(excelPath);
    const statKey = `${stat.mtimeMs}:${stat.size}`;
    if (lastSeenStatKey !== null && statKey !== lastSeenStatKey) {
      lastSeenStatKey = statKey;
      scheduleWatchSync();
    } else if (lastSeenStatKey === null) {
      lastSeenStatKey = statKey;
      scheduleWatchSync();
    }
  } catch {
    // File temporarily missing during atomic save; ignore until present.
  }
}

export function startMasterExcelWatcher(): void {
  if (env.NODE_ENV === "test" || !env.reports.watchExcel) {
    return;
  }

  const excelPath = env.reports.masterExcelPath;
  if (!excelPath) {
    console.log(
      "[excelWatcher] MASTER_EXCEL_PATH is unset; live Excel watcher disabled."
    );
    return;
  }

  if (watching) {
    return;
  }

  const targetDir = path.dirname(excelPath);
  const targetBase = path.basename(excelPath);

  try {
    if (fs.existsSync(excelPath)) {
      const stat = fs.statSync(excelPath);
      lastSeenStatKey = `${stat.mtimeMs}:${stat.size}`;
      lastFileModified = stat.mtime.toISOString();
    }
  } catch {
    // Ignore initial stat failure; startup sync will report if missing.
  }

  if (fs.existsSync(targetDir)) {
    try {
      dirWatcher = fs.watch(targetDir, { persistent: false }, (_eventType, filename) => {
        if (!filename) {
          scheduleWatchSync();
          return;
        }
        const changedName = path.basename(filename.toString());
        if (changedName.startsWith(".~lock.") || changedName.startsWith("~$")) {
          return;
        }
        if (changedName === targetBase) {
          scheduleWatchSync();
        }
      });
      dirWatcher.on("error", (err) => {
        console.warn("[excelWatcher] Directory watcher error:", err.message);
      });
    } catch (err) {
      console.warn(
        "[excelWatcher] Could not start fs.watch on directory; relying on stat polling:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  pollTimer = setInterval(() => {
    void pollFileStat();
  }, env.reports.watchPollMs);
  if (typeof pollTimer.unref === "function") {
    pollTimer.unref();
  }

  watching = true;
  emitStatus();
  console.log(
    `[excelWatcher] Watching ${excelPath} (debounce ${env.reports.watchDebounceMs}ms, poll ${env.reports.watchPollMs}ms)`
  );

  // Sync on startup so any workbook edits saved while the server was stopped are ingested.
  void syncMasterExcelNow("startup", { force: false });
}

export function stopMasterExcelWatcher(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (dirWatcher) {
    try {
      dirWatcher.close();
    } catch {
      // Ignore close error on shutdown
    }
    dirWatcher = null;
  }
  watching = false;
  pendingWatchResync = false;
}
