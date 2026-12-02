import { OutletType, PaymentMethod, PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function monthDayUtc(year: number, month: number, day: number, hour = 10): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, 0, 0));
}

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
  const thika = await prisma.territory.upsert({
    where: { name_regionId: { name: "Thika", regionId: central.id } },
    update: {},
    create: { name: "Thika", regionId: central.id },
  });
  const kisii = await prisma.territory.upsert({
    where: { name_regionId: { name: "Kisii", regionId: western.id } },
    update: {},
    create: { name: "Kisii", regionId: western.id },
  });
  const kisumu = await prisma.territory.upsert({
    where: { name_regionId: { name: "Kisumu", regionId: western.id } },
    update: {},
    create: { name: "Kisumu", regionId: western.id },
  });
  const meru = await prisma.territory.upsert({
    where: { name_regionId: { name: "Meru", regionId: eastern.id } },
    update: {},
    create: { name: "Meru", regionId: eastern.id },
  });
  const embu = await prisma.territory.upsert({
    where: { name_regionId: { name: "Embu", regionId: eastern.id } },
    update: {},
    create: { name: "Embu", regionId: eastern.id },
  });

  // Dev-only demo password — CHANGE BEFORE ANY PRODUCTION DEPLOYMENT.
  const passwordHash = await bcrypt.hash("changeme123", 10);

  const demoUsers: Array<{
    phone: string;
    name: string;
    email: string;
    role: Role;
    regionId?: string;
    territoryId?: string;
  }> = [
    {
      phone: "0700000000",
      name: "System Admin",
      email: "admin@rvbrewing.local",
      role: "admin",
    },
    {
      phone: "0700000001",
      name: "Grace Wanjiku",
      email: "grace.csuite@rvbrewing.local",
      role: "csuite",
    },
    {
      phone: "0700000002",
      name: "David Kamau",
      email: "david.national@rvbrewing.local",
      role: "national_manager",
    },
    {
      phone: "0700000003",
      name: "Peter Mwangi",
      email: "peter.central@rvbrewing.local",
      role: "regional_manager",
      regionId: central.id,
    },
    {
      phone: "0700000010",
      name: "Faith Njeri",
      email: "faith.rep@rvbrewing.local",
      role: "rep",
      regionId: central.id,
      territoryId: nairobi.id,
    },
    {
      phone: "0700000011",
      name: "Brian Otieno",
      email: "brian.rep@rvbrewing.local",
      role: "rep",
      regionId: western.id,
      territoryId: kisii.id,
    },
    {
      phone: "0700000012",
      name: "Mercy Kendi",
      email: "mercy.rep@rvbrewing.local",
      role: "rep",
      regionId: eastern.id,
      territoryId: meru.id,
    },
  ];

  const userByPhone = new Map<string, string>();
  for (const u of demoUsers) {
    const record = await prisma.user.upsert({
      where: { phone: u.phone },
      update: {
        name: u.name,
        email: u.email,
        role: u.role,
        regionId: u.regionId ?? null,
        territoryId: u.territoryId ?? null,
        active: true,
      },
      create: {
        name: u.name,
        phone: u.phone,
        email: u.email,
        passwordHash,
        role: u.role,
        regionId: u.regionId ?? null,
        territoryId: u.territoryId ?? null,
      },
    });
    userByPhone.set(u.phone, record.id);
  }

  const faithId = userByPhone.get("0700000010")!;
  const brianId = userByPhone.get("0700000011")!;
  const mercyId = userByPhone.get("0700000012")!;

  const skusSeed = [
    { name: "SUPA #2", code: "SUPA-02", category: "Spirits", uom: "box", unitPrice: 1200 },
    { name: "SPACE #2", code: "SPACE-02", category: "Spirits", uom: "box", unitPrice: 950 },
    { name: "RV LAGER 500ML", code: "RV-LAG-500", category: "Beer", uom: "crate", unitPrice: 2400 },
    { name: "RV STOUT 500ML", code: "RV-STO-500", category: "Beer", uom: "crate", unitPrice: 2600 },
  ];

  const skuMap = new Map<string, { id: string; unitPrice: number }>();
  for (const s of skusSeed) {
    const sku = await prisma.sKU.upsert({
      where: { name: s.name },
      update: { code: s.code, category: s.category, uom: s.uom, unitPrice: s.unitPrice, active: true },
      create: s,
    });
    skuMap.set(s.code, { id: sku.id, unitPrice: Number(sku.unitPrice) });
  }

  const now = new Date();
  const curYear = now.getUTCFullYear();
  const curMonth = now.getUTCMonth() + 1;

  // Multi-month targets (current month + 3 preceding months) for MTD/QTD/YTD & baseline charts.
  const repTargetsConfig = [
    {
      repId: faithId,
      regionId: central.id,
      territoryId: nairobi.id,
      monthly: [
        { delta: -3, salesTarget: 420000, salesActual: 385000, colTarget: 360000, colActual: 324000 },
        { delta: -2, salesTarget: 440000, salesActual: 410000, colTarget: 380000, colActual: 342000 },
        { delta: -1, salesTarget: 450000, salesActual: 418000, colTarget: 390000, colActual: 351000 },
        { delta: 0, salesTarget: 480000, salesActual: 446400, colTarget: 400000, colActual: 356000 }, // 93% (green)
      ],
    },
    {
      repId: brianId,
      regionId: western.id,
      territoryId: kisii.id,
      monthly: [
        { delta: -3, salesTarget: 320000, salesActual: 245000, colTarget: 280000, colActual: 182000 },
        { delta: -2, salesTarget: 330000, salesActual: 230000, colTarget: 280000, colActual: 173600 },
        { delta: -1, salesTarget: 340000, salesActual: 215000, colTarget: 290000, colActual: 185600 },
        { delta: 0, salesTarget: 350000, salesActual: 213500, colTarget: 300000, colActual: 192000 }, // 61% (urgent)
      ],
    },
    {
      repId: mercyId,
      regionId: eastern.id,
      territoryId: meru.id,
      monthly: [
        { delta: -3, salesTarget: 300000, salesActual: 252000, colTarget: 260000, colActual: 208000 },
        { delta: -2, salesTarget: 310000, salesActual: 248000, colTarget: 270000, colActual: 210600 },
        { delta: -1, salesTarget: 315000, salesActual: 245000, colTarget: 275000, colActual: 211750 },
        { delta: 0, salesTarget: 320000, salesActual: 243200, colTarget: 280000, colActual: 218400 }, // 76% (monitor)
      ],
    },
  ];

  for (const cfg of repTargetsConfig) {
    for (const m of cfg.monthly) {
      const period = addMonths(curYear, curMonth, m.delta);
      await prisma.target.upsert({
        where: {
          repId_year_month: {
            repId: cfg.repId,
            year: period.year,
            month: period.month,
          },
        },
        update: {
          regionId: cfg.regionId,
          territoryId: cfg.territoryId,
          salesTarget: m.salesTarget,
          salesActual: m.salesActual,
          collectionTarget: m.colTarget,
          collectionActual: m.colActual,
        },
        create: {
          repId: cfg.repId,
          regionId: cfg.regionId,
          territoryId: cfg.territoryId,
          year: period.year,
          month: period.month,
          salesTarget: m.salesTarget,
          salesActual: m.salesActual,
          collectionTarget: m.colTarget,
          collectionActual: m.colActual,
        },
      });
    }
  }

  const outletsSeed: Array<{
    externalId: string;
    name: string;
    ownerContactName: string;
    phone: string;
    outletType: OutletType;
    latitude: number;
    longitude: number;
    territoryId: string;
    assignedRepId: string;
  }> = [
    {
      externalId: "seed-outlet-1",
      name: "Westlands Craft Bar",
      ownerContactName: "Samuel Ochieng",
      phone: "0711000001",
      outletType: "bar",
      latitude: -1.264793,
      longitude: 36.804901,
      territoryId: nairobi.id,
      assignedRepId: faithId,
    },
    {
      externalId: "seed-outlet-2",
      name: "Metro Central Distributors",
      ownerContactName: "Ann Muthoni",
      phone: "0711000002",
      outletType: "distributor",
      latitude: -1.286389,
      longitude: 36.817223,
      territoryId: nairobi.id,
      assignedRepId: faithId,
    },
    {
      externalId: "seed-outlet-3",
      name: "Thika Road Liquor Mart",
      ownerContactName: "Joseph Njoroge",
      phone: "0711000003",
      outletType: "wholesale",
      latitude: -1.033239,
      longitude: 37.069328,
      territoryId: thika.id,
      assignedRepId: faithId,
    },
    {
      externalId: "seed-outlet-4",
      name: "Kisii Highlands Distributors",
      ownerContactName: "Beatrice Moraa",
      phone: "0711000004",
      outletType: "distributor",
      latitude: -0.68174,
      longitude: 34.76666,
      territoryId: kisii.id,
      assignedRepId: brianId,
    },
    {
      externalId: "seed-outlet-5",
      name: "Lakeview Lounge Kisumu",
      ownerContactName: "Kevin Onyango",
      phone: "0711000005",
      outletType: "restaurant",
      latitude: -0.091702,
      longitude: 34.767956,
      territoryId: kisumu.id,
      assignedRepId: brianId,
    },
    {
      externalId: "seed-outlet-6",
      name: "Mount Kenya Spirits Depot",
      ownerContactName: "Martin Mutuma",
      phone: "0711000006",
      outletType: "distributor",
      latitude: 0.047035,
      longitude: 37.649803,
      territoryId: meru.id,
      assignedRepId: mercyId,
    },
    {
      externalId: "seed-outlet-7",
      name: "Embu Junction Wines & Spirits",
      ownerContactName: "Lucy Wambui",
      phone: "0711000007",
      outletType: "retail",
      latitude: -0.53112,
      longitude: 37.45061,
      territoryId: embu.id,
      assignedRepId: mercyId,
    },
  ];

  const outletMap = new Map<string, string>();
  for (const o of outletsSeed) {
    const outlet = await prisma.outlet.upsert({
      where: { externalId: o.externalId },
      update: {
        name: o.name,
        ownerContactName: o.ownerContactName,
        phone: o.phone,
        outletType: o.outletType,
        latitude: o.latitude,
        longitude: o.longitude,
        territoryId: o.territoryId,
        assignedRepId: o.assignedRepId,
        status: "active",
      },
      create: o,
    });
    outletMap.set(o.externalId, outlet.id);
  }

  const supa = skuMap.get("SUPA-02")!;
  const space = skuMap.get("SPACE-02")!;
  const lager = skuMap.get("RV-LAG-500")!;
  const stout = skuMap.get("RV-STO-500")!;

  const prevMonth1 = addMonths(curYear, curMonth, -1);
  const prevMonth2 = addMonths(curYear, curMonth, -2);

  const visitsSeed = [
    {
      externalId: "seed-visit-1",
      outletId: outletMap.get("seed-outlet-1")!,
      repId: faithId,
      visitDatetime: monthDayUtc(curYear, curMonth, 1, 9),
      gpsLat: -1.2648,
      gpsLng: 36.8049,
      generalComments: "Strong weekend restock; requested branded cooler sticker.",
      ourFacings: 14,
      totalFacings: 28,
      competitor: {
        competitorBrand: "Tusker",
        competitorSku: "500ml",
        shelfFacings: 10,
        priceObserved: 250,
        promoNotes: "Weekend happy hour bundle",
      },
      deliveries: [
        { sku: lager, boxes: 18 },
        { sku: supa, boxes: 24 },
      ],
    },
    {
      externalId: "seed-visit-2",
      outletId: outletMap.get("seed-outlet-2")!,
      repId: faithId,
      visitDatetime: monthDayUtc(curYear, curMonth, 1, 14),
      gpsLat: -1.2864,
      gpsLng: 36.8172,
      generalComments: "Wholesale distributor monthly order delivered in full.",
      ourFacings: 22,
      totalFacings: 40,
      competitor: {
        competitorBrand: "Chrome",
        competitorSku: "250ml",
        shelfFacings: 12,
        priceObserved: 220,
        promoNotes: "Buy 10 get 1 trade promo",
      },
      deliveries: [
        { sku: supa, boxes: 80 },
        { sku: space, boxes: 60 },
        { sku: stout, boxes: 25 },
      ],
    },
    {
      externalId: "seed-visit-3",
      outletId: outletMap.get("seed-outlet-4")!,
      repId: brianId,
      visitDatetime: monthDayUtc(curYear, curMonth, 1, 11),
      gpsLat: -0.6817,
      gpsLng: 34.7667,
      generalComments: "Tight credit check — partial delivery until balance clears.",
      ourFacings: 9,
      totalFacings: 30,
      competitor: {
        competitorBrand: "Kenya Cane",
        competitorSku: "250ml",
        shelfFacings: 15,
        priceObserved: 240,
        promoNotes: "Poster campaign at counter",
      },
      deliveries: [
        { sku: space, boxes: 35 },
        { sku: lager, boxes: 12 },
      ],
    },
    {
      externalId: "seed-visit-4",
      outletId: outletMap.get("seed-outlet-6")!,
      repId: mercyId,
      visitDatetime: monthDayUtc(curYear, curMonth, 1, 13),
      gpsLat: 0.047,
      gpsLng: 37.6498,
      generalComments: "Steady pull on SUPA #2 across Meru town.",
      ourFacings: 16,
      totalFacings: 36,
      competitor: {
        competitorBrand: "Captain Morgan",
        competitorSku: "250ml",
        shelfFacings: 11,
        priceObserved: 310,
        promoNotes: "Eye-level shelf placement",
      },
      deliveries: [
        { sku: supa, boxes: 50 },
        { sku: stout, boxes: 15 },
      ],
    },
    {
      externalId: "seed-visit-5",
      outletId: outletMap.get("seed-outlet-2")!,
      repId: faithId,
      visitDatetime: monthDayUtc(prevMonth1.year, prevMonth1.month, 15, 10),
      gpsLat: -1.2864,
      gpsLng: 36.8172,
      generalComments: "Prior month distributor replenishment.",
      ourFacings: 20,
      totalFacings: 38,
      competitor: {
        competitorBrand: "Tusker",
        competitorSku: "500ml",
        shelfFacings: 12,
        priceObserved: 250,
        promoNotes: "Standard pricing",
      },
      deliveries: [{ sku: supa, boxes: 70 }],
    },
    {
      externalId: "seed-visit-6",
      outletId: outletMap.get("seed-outlet-6")!,
      repId: mercyId,
      visitDatetime: monthDayUtc(prevMonth2.year, prevMonth2.month, 18, 12),
      gpsLat: 0.047,
      gpsLng: 37.6498,
      generalComments: "Two months ago stock check & delivery.",
      ourFacings: 15,
      totalFacings: 35,
      competitor: {
        competitorBrand: "Chrome",
        competitorSku: "250ml",
        shelfFacings: 14,
        priceObserved: 225,
        promoNotes: "Counter display",
      },
      deliveries: [{ sku: space, boxes: 40 }],
    },
  ];

  for (const v of visitsSeed) {
    const existing = await prisma.visit.findUnique({ where: { externalId: v.externalId } });
    if (!existing) {
      await prisma.visit.create({
        data: {
          externalId: v.externalId,
          outletId: v.outletId,
          repId: v.repId,
          visitDatetime: v.visitDatetime,
          gpsLat: v.gpsLat,
          gpsLng: v.gpsLng,
          generalComments: v.generalComments,
          shareOfShelf: {
            create: {
              ourFacings: v.ourFacings,
              totalFacings: v.totalFacings,
            },
          },
          competitorObs: {
            create: [v.competitor],
          },
          deliveries: {
            create: v.deliveries.map((d) => ({
              outletId: v.outletId,
              repId: v.repId,
              skuId: d.sku.id,
              boxesDelivered: d.boxes,
              unitValue: d.sku.unitPrice,
              lineTotal: Number((d.boxes * d.sku.unitPrice).toFixed(2)),
              deliveryDatetime: v.visitDatetime,
            })),
          },
        },
      });
    }
  }

  const collectionsSeed: Array<{
    externalId: string;
    outletId: string;
    distributorId?: string;
    repId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    collectionDatetime: Date;
    referenceNumber: string;
    notes: string;
  }> = [
    {
      externalId: "seed-col-1",
      outletId: outletMap.get("seed-outlet-2")!,
      distributorId: outletMap.get("seed-outlet-2")!,
      repId: faithId,
      amount: 210000,
      paymentMethod: "bank_transfer",
      collectionDatetime: monthDayUtc(curYear, curMonth, 1, 15),
      referenceNumber: "EFT-2026-001",
      notes: "Metro Central monthly settlement",
    },
    {
      externalId: "seed-col-2",
      outletId: outletMap.get("seed-outlet-1")!,
      repId: faithId,
      amount: 146000,
      paymentMethod: "mpesa",
      collectionDatetime: monthDayUtc(curYear, curMonth, 1, 11),
      referenceNumber: "MPESA-89120A",
      notes: "Westlands Craft Bar till payment",
    },
    {
      externalId: "seed-col-3",
      outletId: outletMap.get("seed-outlet-4")!,
      distributorId: outletMap.get("seed-outlet-4")!,
      repId: brianId,
      amount: 112000,
      paymentMethod: "cheque",
      collectionDatetime: monthDayUtc(curYear, curMonth, 1, 12),
      referenceNumber: "CHQ-441209",
      notes: "Kisii Highlands partial settlement",
    },
    {
      externalId: "seed-col-4",
      outletId: outletMap.get("seed-outlet-5")!,
      repId: brianId,
      amount: 80000,
      paymentMethod: "cash",
      collectionDatetime: monthDayUtc(curYear, curMonth, 1, 16),
      referenceNumber: "CASH-0192",
      notes: "COD payment on delivery",
    },
    {
      externalId: "seed-col-5",
      outletId: outletMap.get("seed-outlet-6")!,
      distributorId: outletMap.get("seed-outlet-6")!,
      repId: mercyId,
      amount: 218400,
      paymentMethod: "mpesa",
      collectionDatetime: monthDayUtc(curYear, curMonth, 1, 14),
      referenceNumber: "MPESA-77419C",
      notes: "Mt Kenya Depot full settlement",
    },
  ];

  for (const c of collectionsSeed) {
    await prisma.collection.upsert({
      where: { externalId: c.externalId },
      update: {
        amount: c.amount,
        paymentMethod: c.paymentMethod,
        collectionDatetime: c.collectionDatetime,
        referenceNumber: c.referenceNumber,
        notes: c.notes,
      },
      create: c,
    });
  }

  console.log("Seed complete.");
  console.log("Demo accounts (password: changeme123):");
  console.log("  0700000000 -> admin (System Admin)");
  console.log("  0700000001 -> csuite (Grace Wanjiku)");
  console.log("  0700000002 -> national_manager (David Kamau)");
  console.log("  0700000003 -> regional_manager / Central (Peter Mwangi)");
  console.log("  0700000010 -> rep / Nairobi (Faith Njeri)");
  console.log("  0700000011 -> rep / Kisii (Brian Otieno)");
  console.log("  0700000012 -> rep / Meru (Mercy Kendi)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
