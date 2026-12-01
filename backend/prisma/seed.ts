import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  const central = await prisma.region.upsert({
    where: { name: "Central" },
    update: {},
    create: { name: "Central" },
  });
  const western = await prisma.region.upsert({
    where: { name: "Western Kenya" },
    update: {},
    create: { name: "Western Kenya" },
  });
  const eastern = await prisma.region.upsert({
    where: { name: "Eastern Kenya" },
    update: {},
    create: { name: "Eastern Kenya" },
  });

  const nairobi = await prisma.territory.upsert({
    where: { name_regionId: { name: "Nairobi", regionId: central.id } },
    update: {},
    create: { name: "Nairobi", regionId: central.id },
  });
  await prisma.territory.upsert({
    where: { name_regionId: { name: "Kisii", regionId: western.id } },
    update: {},
    create: { name: "Kisii", regionId: western.id },
  });
  await prisma.territory.upsert({
    where: { name_regionId: { name: "Meru", regionId: eastern.id } },
    update: {},
    create: { name: "Meru", regionId: eastern.id },
  });

  // Dev-only admin account — CHANGE THIS PASSWORD before any real deployment.
  const passwordHash = await bcrypt.hash("changeme123", 10);
  await prisma.user.upsert({
    where: { phone: "0700000000" },
    update: {},
    create: {
      name: "System Admin",
      phone: "0700000000",
      email: "admin@rvbrewing.local",
      passwordHash,
      role: "admin",
    },
  });

  await prisma.sKU.upsert({
    where: { name: "SUPA #2" },
    update: { code: "SUPA-02" },
    create: { name: "SUPA #2", code: "SUPA-02", unitPrice: 1200 },
  });
  await prisma.sKU.upsert({
    where: { name: "SPACE #2" },
    update: { code: "SPACE-02" },
    create: { name: "SPACE #2", code: "SPACE-02", unitPrice: 950 },
  });

  console.log("Seed complete. Dev admin login: phone 0700000000 / password changeme123");
  console.log(`Sample territory: ${nairobi.name}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
