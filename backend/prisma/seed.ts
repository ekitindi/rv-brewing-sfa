import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcrypt";
import { importMasterPayload, MasterImportPayload } from "../src/lib/masterImport";

const execFileAsync = promisify(execFile);
const prisma = new PrismaClient();

async function ensureManagerAccount(params: {
  phone: string;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  regionId?: string | null;
}) {
  return prisma.user.upsert({
    where: { phone: params.phone },
    update: {
      name: params.name,
      email: params.email,
      role: params.role,
      passwordHash: params.passwordHash,
      regionId: params.regionId ?? null,
      active: true,
    },
    create: {
      name: params.name,
      phone: params.phone,
      email: params.email,
      passwordHash: params.passwordHash,
      role: params.role,
      regionId: params.regionId ?? null,
      active: true,
    },
  });
}

async function activateRealRepLogin(
  repName: string,
  devPhone: string,
  passwordHash: string
) {
  const rep = await prisma.user.findFirst({
    where: { name: { equals: repName, mode: "insensitive" }, role: "rep" },
  });
  if (!rep) {
    console.warn(`Warning: imported rep '${repName}' not found for dev login ${devPhone}`);
    return;
  }

  // Clear any previous owner of this devPhone before reassigning
  await prisma.user.updateMany({
    where: { phone: devPhone, id: { not: rep.id } },
    data: { phone: `archived-${devPhone}-${Date.now()}`, active: false },
  });

  await prisma.user.update({
    where: { id: rep.id },
    data: {
      phone: devPhone,
      passwordHash,
      active: true,
    },
  });
}

async function main() {
  const passwordHash = await bcrypt.hash("changeme123", 10);
  const masterExcelPath = process.env.MASTER_EXCEL_PATH || "";
  const pythonBin = process.env.PYTHON_BIN || "python3";
  const syncScriptPath = path.resolve(process.cwd(), "../scripts/sync_master_excel.py");

  if (masterExcelPath && fs.existsSync(masterExcelPath) && fs.existsSync(syncScriptPath)) {
    console.log(`Syncing real dataset from: ${masterExcelPath}`);

    // Replace previous dummy demo data cleanly before loading real Excel records.
    await prisma.$transaction([
      prisma.refreshToken.deleteMany(),
      prisma.competitorObservation.deleteMany(),
      prisma.shareOfShelf.deleteMany(),
      prisma.deliverySKU.deleteMany(),
      prisma.collection.deleteMany(),
      prisma.visit.deleteMany(),
      prisma.skuMonthlyVolume.deleteMany(),
      prisma.dealerMonthlyPerformance.deleteMany(),
      prisma.distributorCollectionMonthly.deleteMany(),
      prisma.weeklySales.deleteMany(),
      prisma.target.deleteMany(),
      prisma.outlet.deleteMany(),
      prisma.sKU.deleteMany(),
      prisma.user.deleteMany({ where: { phone: { not: "0700000000" } } }),
      prisma.territory.deleteMany(),
      prisma.region.deleteMany(),
    ]);

    const { stdout } = await execFileAsync(
      pythonBin,
      [syncScriptPath, "--file", masterExcelPath, "--json-stdout"],
      { maxBuffer: 50 * 1024 * 1024, timeout: 60_000 }
    );
    const payload = JSON.parse(stdout) as MasterImportPayload;
    const summary = await importMasterPayload(payload);
    console.log("Master Excel import summary:", summary);

    const central = await prisma.region.findUnique({ where: { name: "Central" } });
    const western = await prisma.region.findUnique({ where: { name: "Western Kenya" } });
    const eastern = await prisma.region.findUnique({ where: { name: "Eastern Kenya" } });

    await ensureManagerAccount({
      phone: "0700000000",
      name: "System Admin",
      email: "admin@rvbrewing.local",
      role: "admin",
      passwordHash,
    });
    await ensureManagerAccount({
      phone: "0700000001",
      name: "C-Suite Executive",
      email: "csuite@rvbrewing.local",
      role: "csuite",
      passwordHash,
    });
    await ensureManagerAccount({
      phone: "0700000002",
      name: "National Sales Manager",
      email: "national@rvbrewing.local",
      role: "national_manager",
      passwordHash,
    });
    await ensureManagerAccount({
      phone: "0700000003",
      name: "Central Regional Manager",
      email: "rm.central@rvbrewing.local",
      role: "regional_manager",
      passwordHash,
      regionId: central?.id ?? null,
    });
    await ensureManagerAccount({
      phone: "0700000004",
      name: "Western Regional Manager",
      email: "rm.western@rvbrewing.local",
      role: "regional_manager",
      passwordHash,
      regionId: western?.id ?? null,
    });
    await ensureManagerAccount({
      phone: "0700000005",
      name: "Eastern Regional Manager",
      email: "rm.eastern@rvbrewing.local",
      role: "regional_manager",
      passwordHash,
      regionId: eastern?.id ?? null,
    });

    await activateRealRepLogin("Florence Ngishu", "0700000010", passwordHash);
    await activateRealRepLogin("Daniel Moi", "0700000011", passwordHash);
    await activateRealRepLogin("Josphat Kisavi", "0700000012", passwordHash);

    console.log("Real-data seed complete. Active login accounts (password: changeme123):");
    console.log("  0700000000 -> admin (System Admin)");
    console.log("  0700000001 -> csuite (C-Suite Executive)");
    console.log("  0700000002 -> national_manager (National Sales Manager)");
    console.log("  0700000003 -> regional_manager / Central");
    console.log("  0700000004 -> regional_manager / Western Kenya");
    console.log("  0700000005 -> regional_manager / Eastern Kenya");
    console.log("  0700000010 -> rep / Central (Florence Ngishu)");
    console.log("  0700000011 -> rep / Western Kenya (Daniel Moi)");
    console.log("  0700000012 -> rep / Eastern Kenya (Josphat Kisavi)");
    return;
  }

  // Fallback minimal seed when MASTER_EXCEL_PATH is not present (e.g. CI).
  const central = await prisma.region.upsert({
    where: { name: "Central" },
    update: {},
    create: { name: "Central" },
  });
  await prisma.region.upsert({
    where: { name: "Western Kenya" },
    update: {},
    create: { name: "Western Kenya" },
  });
  await prisma.region.upsert({
    where: { name: "Eastern Kenya" },
    update: {},
    create: { name: "Eastern Kenya" },
  });
  await prisma.territory.upsert({
    where: { name_regionId: { name: "Nairobi", regionId: central.id } },
    update: {},
    create: { name: "Nairobi", regionId: central.id },
  });
  await ensureManagerAccount({
    phone: "0700000000",
    name: "System Admin",
    email: "admin@rvbrewing.local",
    role: "admin",
    passwordHash,
  });
  console.log("Minimal seed complete (MASTER_EXCEL_PATH not configured/found).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
