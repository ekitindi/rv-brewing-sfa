import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import { env } from "../config/env";
import { createApp } from "../app";
import { prisma } from "../lib/prisma";

jest.mock("../lib/prisma", () => ({
  prisma: {
    $transaction: jest.fn(),
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    region: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    territory: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    sKU: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      upsert: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    outlet: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    visit: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    deliverySKU: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    collection: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    syncLog: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    target: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findUnique: jest.fn(),
      upsert: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      delete: jest.fn(),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    skuMonthlyVolume: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      upsert: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    dealerMonthlyPerformance: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      upsert: jest.fn(),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    distributorCollectionMonthly: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      upsert: jest.fn(),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    weeklySales: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      upsert: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  },
}));

const mockPrisma = prisma as unknown as {
  $transaction: jest.Mock;
  user: Record<string, jest.Mock>;
  refreshToken: Record<string, jest.Mock>;
  region: Record<string, jest.Mock>;
  territory: Record<string, jest.Mock>;
  sKU: Record<string, jest.Mock>;
  outlet: Record<string, jest.Mock>;
  visit: Record<string, jest.Mock>;
  deliverySKU: Record<string, jest.Mock>;
  collection: Record<string, jest.Mock>;
  syncLog: Record<string, jest.Mock>;
  target: Record<string, jest.Mock>;
  skuMonthlyVolume: Record<string, jest.Mock>;
  dealerMonthlyPerformance: Record<string, jest.Mock>;
  distributorCollectionMonthly: Record<string, jest.Mock>;
  weeklySales: Record<string, jest.Mock>;
};

function makeToken(payload: {
  id: string;
  role: string;
  regionId?: string;
  territoryId?: string;
}) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "1h" });
}

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const REP_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_REP_ID = "33333333-3333-4333-8333-333333333333";
const REGION_A_ID = "44444444-4444-4444-8444-444444444444";
const REGION_B_ID = "55555555-5555-4555-8555-555555555555";
const TERRITORY_ID = "66666666-6666-4666-8666-666666666666";
const OUTLET_ID = "77777777-7777-4777-8777-777777777777";
const SKU_ID = "88888888-8888-4888-8888-888888888888";

describe("Phase 1 API endpoints", () => {
  const app = createApp();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Auth flow (/auth)", () => {
    it("logs in, rotates refresh token, and logs out", async () => {
      const passwordHash = await bcrypt.hash("secret1234", 4);
      const userRecord = {
        id: ADMIN_ID,
        name: "System Admin",
        phone: "0700000000",
        email: "admin@rvbrewing.local",
        passwordHash,
        role: "admin",
        regionId: null,
        territoryId: null,
        active: true,
      };

      mockPrisma.user.findUnique.mockResolvedValueOnce(userRecord);
      mockPrisma.refreshToken.create.mockResolvedValueOnce({ id: "rt-1" });

      const loginRes = await request(app)
        .post("/auth/login")
        .send({ phone: "0700000000", password: "secret1234" });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.token).toBeTruthy();
      expect(loginRes.body.refreshToken).toBeTruthy();
      expect(loginRes.body.user.passwordHash).toBeUndefined();

      mockPrisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: "rt-1",
        userId: ADMIN_ID,
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        user: userRecord,
      });
      mockPrisma.$transaction.mockResolvedValueOnce([{}, {}]);

      const refreshRes = await request(app)
        .post("/auth/refresh")
        .send({ refreshToken: loginRes.body.refreshToken });

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.token).toBeTruthy();
      expect(refreshRes.body.refreshToken).toBeTruthy();
      expect(refreshRes.body.refreshToken).not.toBe(loginRes.body.refreshToken);

      mockPrisma.refreshToken.findUnique.mockResolvedValueOnce({
        id: "rt-1",
        userId: ADMIN_ID,
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: new Date(),
        user: userRecord,
      });

      const revokedRes = await request(app)
        .post("/auth/refresh")
        .send({ refreshToken: "revoked-token" });
      expect(revokedRes.status).toBe(401);

      mockPrisma.refreshToken.updateMany.mockResolvedValueOnce({ count: 1 });
      const logoutRes = await request(app)
        .post("/auth/logout")
        .send({ refreshToken: refreshRes.body.refreshToken });
      expect(logoutRes.status).toBe(204);
    });

    it("GET /auth/me returns profile without passwordHash", async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: REP_ID,
        name: "Field Rep",
        phone: "0711111111",
        email: null,
        role: "rep",
        regionId: REGION_A_ID,
        territoryId: TERRITORY_ID,
        active: true,
        externalId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const token = makeToken({ id: REP_ID, role: "rep", regionId: REGION_A_ID });
      const res = await request(app)
        .get("/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(REP_ID);
      expect(res.body.passwordHash).toBeUndefined();
    });
  });

  describe("Users (/users)", () => {
    it("allows admin to create user without returning passwordHash and blocks rep", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });
      const forbiddenRes = await request(app)
        .post("/users")
        .set("Authorization", `Bearer ${repToken}`)
        .send({
          name: "New Rep",
          phone: "0722222222",
          password: "password123",
          role: "rep",
        });
      expect(forbiddenRes.status).toBe(403);

      mockPrisma.user.create.mockResolvedValueOnce({
        id: OTHER_REP_ID,
        name: "New Rep",
        phone: "0722222222",
        email: null,
        role: "rep",
        externalId: null,
        regionId: REGION_A_ID,
        territoryId: TERRITORY_ID,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const adminToken = makeToken({ id: ADMIN_ID, role: "admin" });
      const createRes = await request(app)
        .post("/users")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "New Rep",
          phone: "0722222222",
          password: "password123",
          role: "rep",
          regionId: REGION_A_ID,
          territoryId: TERRITORY_ID,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.id).toBe(OTHER_REP_ID);
      expect(createRes.body.passwordHash).toBeUndefined();
    });

    it("lets national_manager create reps/regional managers but blocks admin/csuite creation", async () => {
      const nmToken = makeToken({ id: ADMIN_ID, role: "national_manager" });

      const forbiddenAdmin = await request(app)
        .post("/users")
        .set("Authorization", `Bearer ${nmToken}`)
        .send({
          name: "Rogue Admin",
          phone: "0799999999",
          password: "password123",
          role: "admin",
        });
      expect(forbiddenAdmin.status).toBe(403);

      mockPrisma.user.create.mockResolvedValueOnce({
        id: OTHER_REP_ID,
        name: "Field Rep",
        phone: "0733333333",
        email: null,
        role: "rep",
        externalId: null,
        regionId: REGION_A_ID,
        territoryId: TERRITORY_ID,
        region: { id: REGION_A_ID, name: "Central" },
        territory: { id: TERRITORY_ID, name: "Nairobi" },
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const okRep = await request(app)
        .post("/users")
        .set("Authorization", `Bearer ${nmToken}`)
        .send({
          name: "Field Rep",
          phone: "0733333333",
          password: "password123",
          role: "rep",
          regionId: REGION_A_ID,
          territoryId: TERRITORY_ID,
        });
      expect(okRep.status).toBe(201);
    });
  });

  describe("Outlets (/outlets)", () => {
    it("returns nearby outlets sorted by distance and enforces RBAC on :id", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });

      mockPrisma.outlet.findMany.mockResolvedValueOnce([
        {
          id: OUTLET_ID,
          name: "Far Outlet",
          latitude: -1.35,
          longitude: 36.9,
          assignedRepId: REP_ID,
          territoryId: TERRITORY_ID,
          status: "active",
        },
        {
          id: "99999999-9999-4999-8999-999999999999",
          name: "Near Outlet",
          latitude: -1.287,
          longitude: 36.818,
          assignedRepId: REP_ID,
          territoryId: TERRITORY_ID,
          status: "active",
        },
      ]);

      const nearbyRes = await request(app)
        .get("/outlets/nearby?lat=-1.286389&lng=36.817223&radiusKm=3")
        .set("Authorization", `Bearer ${repToken}`);

      expect(nearbyRes.status).toBe(200);
      expect(nearbyRes.body).toHaveLength(1);
      expect(nearbyRes.body[0].name).toBe("Near Outlet");
      expect(nearbyRes.body[0].distanceKm).toBeLessThan(1);

      mockPrisma.outlet.findUnique.mockResolvedValueOnce({
        id: OUTLET_ID,
        name: "Another Rep Outlet",
        assignedRepId: OTHER_REP_ID,
        territoryId: TERRITORY_ID,
        territory: { id: TERRITORY_ID, regionId: REGION_A_ID },
      });

      const forbiddenOutlet = await request(app)
        .get(`/outlets/${OUTLET_ID}`)
        .set("Authorization", `Bearer ${repToken}`);
      expect(forbiddenOutlet.status).toBe(403);
    });
  });

  describe("Visits (/visits)", () => {
    it("computes lineTotal from DB SKU unitPrice and rejects unknown SKUs", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });

      mockPrisma.sKU.findMany.mockResolvedValueOnce([]);
      const badSkuRes = await request(app)
        .post("/visits")
        .set("Authorization", `Bearer ${repToken}`)
        .send({
          outletId: OUTLET_ID,
          deliveries: [{ skuId: SKU_ID, boxesDelivered: 2 }],
        });
      expect(badSkuRes.status).toBe(400);

      mockPrisma.sKU.findMany.mockResolvedValueOnce([{ id: SKU_ID, unitPrice: "1200.00" }]);
      mockPrisma.visit.create.mockResolvedValueOnce({
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        outletId: OUTLET_ID,
        repId: REP_ID,
        competitorObs: [],
        shareOfShelf: null,
        deliveries: [
          {
            skuId: SKU_ID,
            boxesDelivered: 3,
            unitValue: 1200,
            lineTotal: 3600,
          },
        ],
      });

      const okRes = await request(app)
        .post("/visits")
        .set("Authorization", `Bearer ${repToken}`)
        .send({
          outletId: OUTLET_ID,
          deliveries: [{ skuId: SKU_ID, boxesDelivered: 3 }],
        });

      expect(okRes.status).toBe(201);
      expect(mockPrisma.visit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            deliveries: {
              create: [
                expect.objectContaining({
                  skuId: SKU_ID,
                  unitValue: 1200,
                  lineTotal: 3600,
                }),
              ],
            },
          }),
        })
      );
    });
  });

  describe("Targets & Reports (/targets, /reports)", () => {
    it("enforces regional manager region scoping on POST /targets", async () => {
      const rmToken = makeToken({
        id: ADMIN_ID,
        role: "regional_manager",
        regionId: REGION_A_ID,
      });

      const res = await request(app)
        .post("/targets")
        .set("Authorization", `Bearer ${rmToken}`)
        .send({
          regionId: REGION_B_ID,
          year: 2026,
          month: 12,
          salesTarget: 100000,
        });

      expect(res.status).toBe(403);
    });

    it("computes MTD/QTD/YTD summary and scopes achievement by rep", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });

      mockPrisma.target.findMany
        .mockResolvedValueOnce([
          {
            year: 2026,
            month: 1,
            salesTarget: "1000",
            salesActual: "800",
            collectionTarget: "1000",
            collectionActual: "600",
          },
          {
            year: 2026,
            month: 2,
            salesTarget: "2000",
            salesActual: "2000",
            collectionTarget: "2000",
            collectionActual: "1800",
          },
        ])
        .mockResolvedValueOnce([
          {
            year: 2025,
            month: 12,
            salesTarget: "1500",
            salesActual: "1400",
            collectionTarget: null,
            collectionActual: "0",
          },
        ]);

      const summaryRes = await request(app)
        .get("/reports/summary?year=2026&month=2")
        .set("Authorization", `Bearer ${repToken}`);

      expect(summaryRes.status).toBe(200);
      expect(summaryRes.body.quarter).toBe("Q1");
      expect(summaryRes.body.baselinePeriod).toEqual({
        year: 2025,
        month: 12,
        salesActual: 1400,
      });
      expect(summaryRes.body.mtd.salesActual).toBe(2000);
      expect(summaryRes.body.qtd.salesActual).toBe(2800);
      expect(summaryRes.body.collectionActionTier).toBe("maintain");
      expect(mockPrisma.target.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ repId: REP_ID }),
        })
      );
    });

    it("returns SKU sell-through, competitor intel, and outlet coverage with role scoping", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });

      mockPrisma.skuMonthlyVolume.findMany.mockResolvedValueOnce([]);
      mockPrisma.deliverySKU.findMany.mockResolvedValueOnce([
        {
          skuId: SKU_ID,
          boxesDelivered: "5",
          lineTotal: "6000",
          sku: { name: "SUPA #2", code: "SUPA-02", uom: "box" },
        },
        {
          skuId: SKU_ID,
          boxesDelivered: "3",
          lineTotal: "3600",
          sku: { name: "SUPA #2", code: "SUPA-02", uom: "box" },
        },
      ]);

      const skuRes = await request(app)
        .get("/reports/sku-sellthrough?year=2026&month=12")
        .set("Authorization", `Bearer ${repToken}`);
      expect(skuRes.status).toBe(200);
      expect(skuRes.body.rows).toEqual([
        {
          skuId: SKU_ID,
          skuName: "SUPA #2",
          skuCode: "SUPA-02",
          uom: "box",
          totalBoxes: 8,
          totalValue: 9600,
          deliveryCount: 2,
        },
      ]);
      expect(mockPrisma.deliverySKU.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ repId: REP_ID }),
        })
      );

      mockPrisma.visit.findMany.mockResolvedValueOnce([
        {
          id: "v-1",
          visitDatetime: new Date("2026-12-01T10:00:00Z"),
          outlet: {
            name: "Kibandaski Bar",
            territory: { name: "Nairobi", region: { name: "Central" } },
          },
          shareOfShelf: { ourFacings: 8, totalFacings: 20 },
          competitorObs: [
            {
              competitorBrand: "Tusker",
              competitorSku: "500ml",
              shelfFacings: 12,
              priceObserved: "250",
              promoNotes: "Cooler branding",
            },
          ],
        },
      ]);

      const intelRes = await request(app)
        .get("/reports/competitor-intel?year=2026&month=12")
        .set("Authorization", `Bearer ${repToken}`);
      expect(intelRes.status).toBe(200);
      expect(intelRes.body.shareOfShelf.avgSharePct).toBeCloseTo(0.4);
      expect(intelRes.body.competitors[0]).toEqual({
        competitorBrand: "Tusker",
        observationCount: 1,
        totalFacings: 12,
        avgPriceObserved: 250,
        latestPromoNote: "Cooler branding",
      });

      mockPrisma.outlet.findMany.mockResolvedValueOnce([
        {
          id: OUTLET_ID,
          name: "Kibandaski Bar",
          outletType: "bar",
          assignedRep: { id: REP_ID, name: "Faith Njeri" },
          territory: { name: "Nairobi", region: { name: "Central" } },
          visits: [{ id: "v-1", visitDatetime: new Date("2026-12-01T10:00:00Z") }],
        },
      ]);

      const coverageRes = await request(app)
        .get("/reports/coverage?year=2026&month=12")
        .set("Authorization", `Bearer ${repToken}`);
      expect(coverageRes.status).toBe(200);
      expect(coverageRes.body.summary.totalOutlets).toBe(1);
      expect(coverageRes.body.summary.visitedInPeriod).toBe(1);
      expect(coverageRes.body.rows[0].visitsInPeriod).toBe(1);
    });

    it("provides regional comparison & rep leaderboard to all roles and enforces rep-detail RBAC", async () => {
      const rmToken = makeToken({
        id: ADMIN_ID,
        role: "regional_manager",
        regionId: REGION_A_ID,
      });

      mockPrisma.region.findMany.mockResolvedValueOnce([
        { id: REGION_A_ID, name: "Central" },
        { id: REGION_B_ID, name: "Western Kenya" },
      ]);
      mockPrisma.target.findMany
        .mockResolvedValueOnce([
          {
            regionId: REGION_A_ID,
            repId: REP_ID,
            year: 2026,
            month: 10,
            salesTarget: "1000",
            salesActual: "900",
          },
          {
            regionId: REGION_B_ID,
            repId: OTHER_REP_ID,
            year: 2026,
            month: 10,
            salesTarget: "1000",
            salesActual: "700",
          },
        ])
        .mockResolvedValueOnce([]);
      mockPrisma.distributorCollectionMonthly.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const regCompRes = await request(app)
        .get("/reports/regional-comparison?year=2026&month=10")
        .set("Authorization", `Bearer ${rmToken}`);
      expect(regCompRes.status).toBe(200);
      expect(regCompRes.body.regions).toHaveLength(2);
      expect(regCompRes.body.global.salesActual).toBe(1600);
      expect(regCompRes.body.global).toHaveProperty("qtdCollectionsKes");
      expect(regCompRes.body.global).toHaveProperty("ytdSalesActual" in regCompRes.body.global ? "ytdSalesActual" : "ytdActual");

      // Regional manager cannot inspect another region's rep detail
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: OTHER_REP_ID,
        name: "Other Region Rep",
        phone: "0744444444",
        role: "rep",
        regionId: REGION_B_ID,
        territoryId: TERRITORY_ID,
        region: { id: REGION_B_ID, name: "Western Kenya" },
        territory: { id: TERRITORY_ID, name: "Kisii" },
      });

      const forbiddenDetail = await request(app)
        .get(`/reports/rep-detail/${OTHER_REP_ID}?year=2026&month=10`)
        .set("Authorization", `Bearer ${rmToken}`);
      expect(forbiddenDetail.status).toBe(403);

      // Rep can view company-wide leaderboard but not another rep's detail
      const repToken = makeToken({ id: REP_ID, role: "rep", regionId: REGION_A_ID });
      mockPrisma.target.findMany
        .mockResolvedValueOnce([
          {
            repId: OTHER_REP_ID,
            salesTarget: "1000",
            salesActual: "950",
            collectionTarget: "100000",
            collectionActual: "90000",
            rep: { id: OTHER_REP_ID, name: "Top Rep" },
            region: { id: REGION_B_ID, name: "Western Kenya" },
            territory: { id: TERRITORY_ID, name: "Kisii" },
          },
          {
            repId: REP_ID,
            salesTarget: "1000",
            salesActual: "800",
            collectionTarget: "100000",
            collectionActual: "75000",
            rep: { id: REP_ID, name: "Me" },
            region: { id: REGION_A_ID, name: "Central" },
            territory: { id: TERRITORY_ID, name: "Nairobi" },
          },
        ])
        .mockResolvedValueOnce([]);

      const lbRes = await request(app)
        .get("/reports/rep-leaderboard?year=2026&month=10")
        .set("Authorization", `Bearer ${repToken}`);
      expect(lbRes.status).toBe(200);
      expect(lbRes.body.summary.currentUserRank).toBe(2);
      expect(lbRes.body.rows[1].isCurrentUser).toBe(true);

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: OTHER_REP_ID,
        name: "Top Rep",
        phone: "0744444444",
        role: "rep",
        regionId: REGION_B_ID,
        territoryId: TERRITORY_ID,
        region: { id: REGION_B_ID, name: "Western Kenya" },
        territory: { id: TERRITORY_ID, name: "Kisii" },
      });
      const repForbidden = await request(app)
        .get(`/reports/rep-detail/${OTHER_REP_ID}?year=2026&month=10`)
        .set("Authorization", `Bearer ${repToken}`);
      expect(repForbidden.status).toBe(403);
    });

    it("enforces role-based visibility on GET /reports/appraisals", async () => {
      // C-Suite sees national + all regions + all reps
      const csToken = makeToken({ id: ADMIN_ID, role: "csuite" });
      mockPrisma.target.findMany
        .mockResolvedValueOnce([
          { year: 2026, month: 9 },
          { year: 2026, month: 8 },
          { year: 2026, month: 7 },
        ])
        .mockResolvedValueOnce([
          {
            repId: REP_ID,
            regionId: REGION_A_ID,
            year: 2026,
            month: 9,
            salesTarget: "1000",
            salesActual: "1000",
            collectionTarget: "100000",
            collectionActual: "95000",
          },
          {
            repId: OTHER_REP_ID,
            regionId: REGION_B_ID,
            year: 2026,
            month: 9,
            salesTarget: "1000",
            salesActual: "700",
            collectionTarget: "100000",
            collectionActual: "60000",
          },
        ]);
      mockPrisma.region.findMany.mockResolvedValueOnce([
        { id: REGION_A_ID, name: "Central" },
        { id: REGION_B_ID, name: "Western Kenya" },
      ]);
      mockPrisma.user.findMany.mockResolvedValueOnce([
        {
          id: REP_ID,
          name: "Rep A",
          regionId: REGION_A_ID,
          region: { name: "Central" },
          territory: { name: "Nairobi" },
        },
        {
          id: OTHER_REP_ID,
          name: "Rep B",
          regionId: REGION_B_ID,
          region: { name: "Western Kenya" },
          territory: { name: "Kisii" },
        },
      ]);
      mockPrisma.distributorCollectionMonthly.findMany.mockResolvedValueOnce([]);
      mockPrisma.dealerMonthlyPerformance.findMany.mockResolvedValueOnce([]);

      const csRes = await request(app)
        .get("/reports/appraisals?periodType=quarterly&year=2026&quarter=3")
        .set("Authorization", `Bearer ${csToken}`);
      expect(csRes.status).toBe(200);
      expect(csRes.body.national).not.toBeNull();
      expect(csRes.body.regions).toHaveLength(2);
      expect(csRes.body.reps).toHaveLength(2);

      // Rep sees only personal appraisal, no national or regions
      const repToken = makeToken({ id: REP_ID, role: "rep", regionId: REGION_A_ID });
      mockPrisma.target.findMany
        .mockResolvedValueOnce([{ year: 2026, month: 9 }])
        .mockResolvedValueOnce([
          {
            repId: REP_ID,
            regionId: REGION_A_ID,
            year: 2026,
            month: 9,
            salesTarget: "1000",
            salesActual: "1000",
            collectionTarget: null,
            collectionActual: "0",
          },
        ]);
      mockPrisma.region.findMany.mockResolvedValueOnce([]);
      mockPrisma.user.findMany.mockResolvedValueOnce([
        {
          id: REP_ID,
          name: "Rep A",
          regionId: REGION_A_ID,
          region: { name: "Central" },
          territory: { name: "Nairobi" },
        },
      ]);
      mockPrisma.distributorCollectionMonthly.findMany.mockResolvedValueOnce([]);
      mockPrisma.dealerMonthlyPerformance.findMany.mockResolvedValueOnce([]);

      const repRes = await request(app)
        .get("/reports/appraisals?periodType=quarterly&year=2026&quarter=3")
        .set("Authorization", `Bearer ${repToken}`);
      expect(repRes.status).toBe(200);
      expect(repRes.body.national).toBeNull();
      expect(repRes.body.regions).toEqual([]);
      expect(repRes.body.reps).toHaveLength(1);
      expect(repRes.body.reps[0].id).toBe(REP_ID);
    });
  });

  describe("Legacy Import (/import/legacy-data)", () => {
    it("blocks non-admin and imports rows for admin", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });
      const forbidden = await request(app)
        .post("/import/legacy-data")
        .set("Authorization", `Bearer ${repToken}`)
        .send({ repData: [{ Rep: "Jane", Year: 2026, Month: 1 }] });
      expect(forbidden.status).toBe(403);

      mockPrisma.region.create.mockResolvedValueOnce({ id: REGION_A_ID, name: "Central" });
      mockPrisma.territory.create.mockResolvedValueOnce({ id: TERRITORY_ID, name: "Nairobi" });
      mockPrisma.user.upsert.mockResolvedValueOnce({
        id: REP_ID,
        name: "Jane",
        regionId: REGION_A_ID,
        territoryId: TERRITORY_ID,
      });
      mockPrisma.target.upsert.mockResolvedValueOnce({ id: "t-1" });
      mockPrisma.sKU.upsert.mockResolvedValueOnce({ id: SKU_ID, name: "SUPA #2" });
      mockPrisma.skuMonthlyVolume.upsert.mockResolvedValueOnce({ id: "sv-1" });

      const adminToken = makeToken({ id: ADMIN_ID, role: "admin" });
      const res = await request(app)
        .post("/import/legacy-data")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          repData: [
            {
              Region: "Central",
              Territory: "Nairobi",
              Rep: "Jane",
              Year: 2026,
              Month: 1,
              Sales_Target: 50000,
              Sales_Actual: 45000,
            },
          ],
          skuData: [
            {
              Region: "Central",
              Territory: "Nairobi",
              Rep: "Jane",
              SKU: "SUPA #2",
              Year: 2026,
              Month: 1,
              Volume: 120,
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        regionsCreated: 1,
        territoriesCreated: 1,
        repsCreated: 1,
        targetsImported: 1,
        skuVolumesImported: 1,
        dealerPerformancesImported: 0,
        collectionsImported: 0,
        weeklySalesImported: 0,
      });
      expect(mockPrisma.target.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.skuMonthlyVolume.deleteMany).not.toHaveBeenCalled();
    });

    it("prunes stale targets, SKU rows, and orphaned legacy reps when reconcile=true", async () => {
      mockPrisma.region.findMany.mockResolvedValueOnce([{ id: REGION_A_ID, name: "Central" }]);
      mockPrisma.territory.findMany.mockResolvedValueOnce([
        { id: TERRITORY_ID, name: "Nyeri/Kirinyaga/Embu", regionId: REGION_A_ID },
      ]);
      mockPrisma.user.findMany.mockResolvedValueOnce([
        {
          id: REP_ID,
          name: "Florence Ngishu",
          regionId: REGION_A_ID,
          territoryId: TERRITORY_ID,
        },
      ]);
      mockPrisma.sKU.findMany.mockResolvedValueOnce([{ id: SKU_ID, name: "SUPA #2" }]);
      mockPrisma.outlet.findMany.mockResolvedValueOnce([]);

      mockPrisma.target.upsert.mockResolvedValueOnce({ id: "t-florence" });
      mockPrisma.skuMonthlyVolume.upsert.mockResolvedValueOnce({ id: "sv-florence" });

      mockPrisma.target.findMany.mockResolvedValueOnce([
        {
          id: "t-florence",
          repId: REP_ID,
          year: 2026,
          month: 11,
          collectionTarget: null,
          collectionActual: 0,
        },
        {
          id: "t-stale-alex",
          repId: OTHER_REP_ID,
          year: 2026,
          month: 11,
          collectionTarget: null,
          collectionActual: 0,
        },
      ]);
      mockPrisma.target.deleteMany.mockResolvedValueOnce({ count: 1 });

      mockPrisma.skuMonthlyVolume.findMany.mockResolvedValueOnce([
        { id: "sv-florence", repId: REP_ID, skuId: SKU_ID, year: 2026, month: 11 },
        { id: "sv-stale-alex", repId: OTHER_REP_ID, skuId: SKU_ID, year: 2026, month: 11 },
      ]);
      mockPrisma.skuMonthlyVolume.deleteMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.user.deleteMany.mockResolvedValueOnce({ count: 1 });

      const adminToken = makeToken({ id: ADMIN_ID, role: "admin" });
      const res = await request(app)
        .post("/import/legacy-data")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          reconcile: true,
          repData: [
            {
              Region: "Central",
              Territory: "Nyeri/Kirinyaga/Embu",
              Rep: "Florence Ngishu",
              Year: 2026,
              Month: 11,
              Sales_Target: 5000,
              Sales_Actual: 3332,
            },
          ],
          skuData: [
            {
              Region: "Central",
              Territory: "Nyeri/Kirinyaga/Embu",
              Rep: "Florence Ngishu",
              SKU: "SUPA #2",
              Year: 2026,
              Month: 11,
              Volume: 320,
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(mockPrisma.target.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            repId: { not: null },
            OR: [{ year: 2026, month: 11 }],
          },
        })
      );
      expect(mockPrisma.target.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ["t-stale-alex"] } },
      });
      expect(mockPrisma.skuMonthlyVolume.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ["sv-stale-alex"] } },
      });
      expect(mockPrisma.dealerMonthlyPerformance.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.distributorCollectionMonthly.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.weeklySales.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.user.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            role: "rep",
            active: false,
            phone: { startsWith: "legacy-" },
          }),
        })
      );
    });

    it("exposes live-status to all roles and gates sync-status to national_manager/admin", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });
      const liveRes = await request(app)
        .get("/import/live-status")
        .set("Authorization", `Bearer ${repToken}`);
      expect(liveRes.status).toBe(200);
      expect(liveRes.body).toMatchObject({
        watching: false,
        syncing: false,
        version: 0,
      });

      const forbiddenStatus = await request(app)
        .get("/import/sync-status")
        .set("Authorization", `Bearer ${repToken}`);
      expect(forbiddenStatus.status).toBe(403);

      const natMgrToken = makeToken({ id: ADMIN_ID, role: "national_manager" });
      const mgrStatus = await request(app)
        .get("/import/sync-status")
        .set("Authorization", `Bearer ${natMgrToken}`);
      expect(mgrStatus.status).toBe(200);
      expect(mgrStatus.body).toMatchObject({
        watching: false,
        syncing: false,
        version: 0,
        counts: {
          regions: 0,
          territories: 0,
          reps: 0,
          skus: 0,
          distributors: 0,
          targets: 0,
          skuMonthlyVolumes: 0,
          dealerPerformances: 0,
          distributorCollections: 0,
          weeklySales: 0,
        },
      });
    });
  });

  describe("Mobile Offline Sync (/outlets, /visits, /collections, /sync)", () => {
    it("deduplicates outlets by externalId and flags update conflicts", async () => {
      const repToken = makeToken({
        id: REP_ID,
        role: "rep",
        territoryId: TERRITORY_ID,
      });

      mockPrisma.outlet.findUnique.mockResolvedValueOnce({
        id: OUTLET_ID,
        externalId: "local-outlet-1",
        name: "Existing Bar",
        latitude: "-1.29",
        longitude: "36.82",
        creditLimit: null,
        territoryId: TERRITORY_ID,
      });

      const dupRes = await request(app)
        .post("/outlets")
        .set("Authorization", `Bearer ${repToken}`)
        .set("X-Device-Id", "android-123")
        .send({
          name: "Existing Bar",
          externalId: "local-outlet-1",
        });

      expect(dupRes.status).toBe(200);
      expect(dupRes.body.deduplicated).toBe(true);
      expect(dupRes.body.latitude).toBe(-1.29);
      expect(mockPrisma.outlet.create).not.toHaveBeenCalled();

      const serverTime = new Date("2026-12-02T12:00:00.000Z");
      const staleExpected = "2026-12-02T11:00:00.000Z";

      mockPrisma.outlet.findUnique.mockResolvedValueOnce({
        id: OUTLET_ID,
        name: "Old Name",
        assignedRepId: REP_ID,
        territoryId: TERRITORY_ID,
        territory: { id: TERRITORY_ID, regionId: REGION_A_ID },
        updatedAt: serverTime,
      });
      mockPrisma.outlet.update.mockResolvedValueOnce({
        id: OUTLET_ID,
        name: "Updated Offline",
        latitude: null,
        longitude: null,
        creditLimit: null,
        assignedRepId: REP_ID,
        territoryId: TERRITORY_ID,
        updatedAt: new Date("2026-12-02T12:05:00.000Z"),
      });
      mockPrisma.syncLog.create.mockResolvedValueOnce({ id: "log-1" });

      const conflictRes = await request(app)
        .patch(`/outlets/${OUTLET_ID}`)
        .set("Authorization", `Bearer ${repToken}`)
        .set("X-Device-Id", "android-123")
        .send({
          name: "Updated Offline",
          expectedUpdatedAt: staleExpected,
        });

      expect(conflictRes.status).toBe(200);
      expect(conflictRes.body.conflict).toBe(true);
      expect(mockPrisma.syncLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            deviceId: "android-123",
            entityType: "Outlet",
            entityId: OUTLET_ID,
            status: "conflict",
          }),
        })
      );
    });

    it("deduplicates visits and collections by externalId", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });

      mockPrisma.visit.findUnique.mockResolvedValueOnce({
        id: "visit-existing-1",
        externalId: "v-ext-1",
        outletId: OUTLET_ID,
        repId: REP_ID,
        gpsLat: "-1.28",
        gpsLng: "36.81",
        competitorObs: [],
        shareOfShelf: null,
        deliveries: [],
      });

      const visitDup = await request(app)
        .post("/visits")
        .set("Authorization", `Bearer ${repToken}`)
        .send({ outletId: OUTLET_ID, externalId: "v-ext-1" });

      expect(visitDup.status).toBe(200);
      expect(visitDup.body.deduplicated).toBe(true);
      expect(visitDup.body.gpsLat).toBe(-1.28);

      mockPrisma.collection.findUnique.mockResolvedValueOnce({
        id: "col-existing-1",
        externalId: "c-ext-1",
        amount: "15000.00",
        paymentMethod: "mpesa",
      });

      const colDup = await request(app)
        .post("/collections")
        .set("Authorization", `Bearer ${repToken}`)
        .send({
          outletId: OUTLET_ID,
          amount: 15000,
          paymentMethod: "mpesa",
          externalId: "c-ext-1",
        });

      expect(colDup.status).toBe(200);
      expect(colDup.body.deduplicated).toBe(true);
      expect(colDup.body.amount).toBe(15000);
    });

    it("returns offline bootstrap bundle and enforces role-scoped sync logs", async () => {
      const repToken = makeToken({
        id: REP_ID,
        role: "rep",
        regionId: REGION_A_ID,
        territoryId: TERRITORY_ID,
      });

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: REP_ID,
        name: "Florence Ngishu",
        phone: "0700000010",
        email: null,
        role: "rep",
        regionId: REGION_A_ID,
        territoryId: TERRITORY_ID,
        active: true,
        region: { id: REGION_A_ID, name: "Central" },
        territory: { id: TERRITORY_ID, name: "Nyeri", regionId: REGION_A_ID },
      });
      mockPrisma.region.findMany.mockResolvedValueOnce([
        {
          id: REGION_A_ID,
          name: "Central",
          territories: [{ id: TERRITORY_ID, name: "Nyeri", regionId: REGION_A_ID }],
        },
      ]);
      mockPrisma.sKU.findMany.mockResolvedValueOnce([
        { id: SKU_ID, name: "STAR ICE #1", unitPrice: "1200.00", active: true },
      ]);
      mockPrisma.target.findMany
        .mockResolvedValueOnce([{ year: 2026, month: 11 }]) // latest period
        .mockResolvedValueOnce([
          {
            repId: REP_ID,
            year: 2026,
            month: 11,
            salesTarget: 5000,
            salesActual: 4500,
            collectionTarget: 200000,
            collectionActual: 180000,
          },
        ]) // repTargets
        .mockResolvedValueOnce([
          { repId: REP_ID, salesTarget: 5000, salesActual: 4500 },
        ]); // allRepMtdTargets
      mockPrisma.outlet.findMany.mockResolvedValueOnce([
        {
          id: OUTLET_ID,
          name: "Susan Karatina",
          latitude: "-0.42",
          longitude: "37.13",
          creditLimit: null,
          territoryId: TERRITORY_ID,
        },
      ]);
      mockPrisma.visit.findMany.mockResolvedValueOnce([]);
      mockPrisma.collection.findMany
        .mockResolvedValueOnce([]) // recentCollections
        .mockResolvedValueOnce([]); // qtdLiveCollections
      mockPrisma.distributorCollectionMonthly.findMany.mockResolvedValueOnce([
        {
          repId: REP_ID,
          year: 2026,
          month: 11,
          salesBilled: 200000,
          collectionsReceived: 180000,
        },
      ]);

      const bootRes = await request(app)
        .get("/sync/bootstrap")
        .set("Authorization", `Bearer ${repToken}`);

      expect(bootRes.status).toBe(200);
      expect(bootRes.body.latestPeriod).toEqual({
        year: 2026,
        month: 11,
        quarter: "Q4",
      });
      expect(bootRes.body.user.passwordHash).toBeUndefined();
      expect(bootRes.body.skus[0].unitPrice).toBe(1200);
      expect(bootRes.body.outlets[0].latitude).toBe(-0.42);
      expect(bootRes.body.performance.mtd.salesActual).toBe(4500);
      expect(bootRes.body.performance.peerRank).toBe(1);

      mockPrisma.syncLog.findMany.mockResolvedValueOnce([
        { id: "log-1", deviceId: "android-123", userId: REP_ID, status: "synced" },
      ]);

      const logsRes = await request(app)
        .get("/sync/logs?status=synced")
        .set("Authorization", `Bearer ${repToken}`);

      expect(logsRes.status).toBe(200);
      expect(mockPrisma.syncLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: REP_ID,
            status: "synced",
          }),
        })
      );
    });
  });

  describe("Volume Trends, Region Filtering, Territory Deletion & Profile Editing", () => {
    it("returns MoM volume trends scoped by region, rep, and RBAC", async () => {
      const csuiteToken = makeToken({ id: ADMIN_ID, role: "csuite" });
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: REGION_A_ID,
        name: "Central",
      });
      mockPrisma.target.findMany.mockResolvedValueOnce([
        {
          year: 2026,
          month: 9,
          salesActual: "10000",
          salesTarget: "12000",
          collectionTarget: "0",
          collectionActual: "0",
        },
        {
          year: 2026,
          month: 10,
          salesActual: "12000",
          salesTarget: "12000",
          collectionTarget: "0",
          collectionActual: "0",
        },
        {
          year: 2026,
          month: 11,
          salesActual: "14527",
          salesTarget: "21000",
          collectionTarget: "0",
          collectionActual: "0",
        },
      ]);
      mockPrisma.distributorCollectionMonthly.findMany.mockResolvedValueOnce([
        {
          year: 2026,
          month: 9,
          salesBilled: "1000000",
          collectionsReceived: "800000",
        },
        {
          year: 2026,
          month: 10,
          salesBilled: "1200000",
          collectionsReceived: "1080000",
        },
        {
          year: 2026,
          month: 11,
          salesBilled: "1500000",
          collectionsReceived: "1350000",
        },
      ]);

      const res = await request(app)
        .get("/reports/volume-trends?year=2026&month=11&region=Central")
        .set("Authorization", `Bearer ${csuiteToken}`);

      expect(res.status).toBe(200);
      expect(res.body.scopeLabel).toBe("Central");
      expect(res.body.points).toHaveLength(3);
      expect(res.body.points[1].momPct).toBeCloseTo(0.2);
      expect(res.body.collectionPoints).toHaveLength(3);
      expect(res.body.collectionPoints[0].salesBilledKes).toBe(1000000);
      expect(res.body.collectionPoints[0].collectionsKes).toBe(800000);
      expect(res.body.collectionPoints[0].collectionRatePct).toBeCloseTo(80.0);
      expect(res.body.collectionPoints[1].collectionRatePct).toBeCloseTo(90.0);
      expect(res.body.collectionPoints[2].collectionRatePct).toBeCloseTo(90.0);

      // Regional manager cannot query volume trends for a rep in another region
      const rmToken = makeToken({
        id: ADMIN_ID,
        role: "regional_manager",
        regionId: REGION_A_ID,
      });
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: OTHER_REP_ID,
        name: "Western Rep",
        regionId: REGION_B_ID,
      });

      const forbiddenTrend = await request(app)
        .get(`/reports/volume-trends?year=2026&month=11&repId=${OTHER_REP_ID}`)
        .set("Authorization", `Bearer ${rmToken}`);
      expect(forbiddenTrend.status).toBe(403);
    });

    it("filters SKU sell-through by region for csuite/managers", async () => {
      const csuiteToken = makeToken({ id: ADMIN_ID, role: "csuite" });
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: REGION_A_ID,
        name: "Central",
      });
      mockPrisma.skuMonthlyVolume.findMany.mockResolvedValueOnce([
        {
          skuId: SKU_ID,
          volume: "420",
          sku: { name: "STAR ICE #1", code: "SI-01", uom: "case", unitPrice: "1000" },
        },
      ]);

      const skuRes = await request(app)
        .get("/reports/sku-sellthrough?year=2026&month=11&region=Central")
        .set("Authorization", `Bearer ${csuiteToken}`);

      expect(skuRes.status).toBe(200);
      expect(mockPrisma.skuMonthlyVolume.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ regionId: REGION_A_ID }),
        })
      );
      expect(skuRes.body.rows[0].totalBoxes).toBe(420);
    });

    it("updates own profile via PATCH /auth/me with password verification", async () => {
      const repToken = makeToken({ id: REP_ID, role: "rep" });
      const currentHash = await bcrypt.hash("oldpass123", 4);

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: REP_ID,
        passwordHash: currentHash,
      });

      const wrongPwRes = await request(app)
        .patch("/auth/me")
        .set("Authorization", `Bearer ${repToken}`)
        .send({ currentPassword: "wrongpass", newPassword: "newpass123" });
      expect(wrongPwRes.status).toBe(400);

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: REP_ID,
        passwordHash: currentHash,
      });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: REP_ID,
        name: "Florence Updated",
        phone: "0700000010",
        email: "florence@rvbrewing.local",
        role: "rep",
        regionId: REGION_A_ID,
        territoryId: TERRITORY_ID,
        region: { id: REGION_A_ID, name: "Central" },
        territory: { id: TERRITORY_ID, name: "Nyeri" },
        active: true,
      });

      const okRes = await request(app)
        .patch("/auth/me")
        .set("Authorization", `Bearer ${repToken}`)
        .send({
          name: "Florence Updated",
          email: "florence@rvbrewing.local",
          currentPassword: "oldpass123",
          newPassword: "newpass123",
          role: "admin",
        });

      expect(okRes.status).toBe(200);
      expect(okRes.body.name).toBe("Florence Updated");
      expect(okRes.body.role).toBe("rep");
    });

    it("allows regional managers to edit reps in their own region only", async () => {
      const rmToken = makeToken({
        id: ADMIN_ID,
        role: "regional_manager",
        regionId: REGION_A_ID,
      });

      // Block editing rep from another region
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: OTHER_REP_ID,
        role: "rep",
        regionId: REGION_B_ID,
      });
      const crossRegionRes = await request(app)
        .patch(`/users/${OTHER_REP_ID}`)
        .set("Authorization", `Bearer ${rmToken}`)
        .send({ name: "Blocked" });
      expect(crossRegionRes.status).toBe(403);

      // Allow editing own-region rep and territory in own region
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: REP_ID,
        role: "rep",
        regionId: REGION_A_ID,
      });
      mockPrisma.territory.findUnique.mockResolvedValueOnce({
        id: TERRITORY_ID,
        regionId: REGION_A_ID,
      });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: REP_ID,
        name: "Rep Edited By RM",
        phone: "0700000010",
        role: "rep",
        regionId: REGION_A_ID,
        territoryId: TERRITORY_ID,
      });

      const okRes = await request(app)
        .patch(`/users/${REP_ID}`)
        .set("Authorization", `Bearer ${rmToken}`)
        .send({ name: "Rep Edited By RM", territoryId: TERRITORY_ID });
      expect(okRes.status).toBe(200);
      expect(okRes.body.name).toBe("Rep Edited By RM");
    });

    it("deletes unused territories and blocks removing territories with linked outlets", async () => {
      const nmToken = makeToken({ id: ADMIN_ID, role: "national_manager" });

      mockPrisma.territory.findUnique.mockResolvedValueOnce({ id: TERRITORY_ID });
      mockPrisma.outlet.count.mockResolvedValueOnce(2);
      mockPrisma.dealerMonthlyPerformance.count.mockResolvedValueOnce(0);
      mockPrisma.distributorCollectionMonthly.count.mockResolvedValueOnce(0);

      const blockedRes = await request(app)
        .delete(`/regions/territories/${TERRITORY_ID}`)
        .set("Authorization", `Bearer ${nmToken}`);
      expect(blockedRes.status).toBe(409);

      mockPrisma.territory.findUnique.mockResolvedValueOnce({ id: TERRITORY_ID });
      mockPrisma.outlet.count.mockResolvedValueOnce(0);
      mockPrisma.dealerMonthlyPerformance.count.mockResolvedValueOnce(0);
      mockPrisma.distributorCollectionMonthly.count.mockResolvedValueOnce(0);
      mockPrisma.territory.delete.mockResolvedValueOnce({ id: TERRITORY_ID });

      const deletedRes = await request(app)
        .delete(`/regions/territories/${TERRITORY_ID}`)
        .set("Authorization", `Bearer ${nmToken}`);
      expect(deletedRes.status).toBe(204);
    });

    it("scopes /reports/churn to sales/activity outlets and deduplicates distributors by region on import", async () => {
      const csuiteToken = makeToken({ id: ADMIN_ID, role: "csuite" });
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: REGION_A_ID,
        name: "Central",
      });
      mockPrisma.outlet.findMany.mockResolvedValueOnce([
        {
          id: OUTLET_ID,
          name: "Viceroy Nyeri",
          outletType: "distributor",
          territory: { name: "Nyeri", region: { name: "Central" } },
          dealerMonthlyPerformances: [
            { year: 2026, month: 10, target: 1000, actual: 900 },
            { year: 2026, month: 11, target: 1000, actual: 1155 },
          ],
          distributorMonthlySummary: [
            { salesBilled: "200000", collectionsReceived: "180000" },
          ],
          deliveries: [],
          collections: [],
        },
      ]);

      const churnRes = await request(app)
        .get("/reports/churn?year=2026&month=11&region=Central")
        .set("Authorization", `Bearer ${csuiteToken}`);

      expect(churnRes.status).toBe(200);
      expect(churnRes.body.rows).toHaveLength(1);
      expect(churnRes.body.rows[0].activityStatus).toBe("active");
      expect(churnRes.body.rows[0].targetCases).toBe(1000);
      expect(churnRes.body.rows[0].actualCases).toBe(1155);
      expect(churnRes.body.rows[0].achievementPct).toBeCloseTo(1.155);
      expect(churnRes.body.rows[0].salesBilledKes).toBe(200000);
      expect(churnRes.body.rows[0].collectionsKes).toBe(180000);
      expect(churnRes.body.rows[0].collectionRate).toBeCloseTo(0.9);
      expect(mockPrisma.outlet.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: "active",
            territory: { regionId: REGION_A_ID },
            OR: expect.arrayContaining([
              expect.objectContaining({
                dealerMonthlyPerformances: expect.any(Object),
              }),
            ]),
          }),
        })
      );

      // Region-level distributor matching reuses one Outlet across territories and prunes orphans
      const TERRITORY_B_ID = "99999999-9999-4999-8999-999999999999";
      mockPrisma.region.findMany.mockResolvedValueOnce([{ id: REGION_A_ID, name: "Central" }]);
      mockPrisma.territory.findMany.mockResolvedValueOnce([
        { id: TERRITORY_ID, name: "Central", regionId: REGION_A_ID },
        { id: TERRITORY_B_ID, name: "Nyeri/Kirinyaga/Embu", regionId: REGION_A_ID },
      ]);
      mockPrisma.user.findMany.mockResolvedValueOnce([
        { id: REP_ID, name: "Florence Ngishu", regionId: REGION_A_ID, territoryId: TERRITORY_B_ID },
      ]);
      mockPrisma.sKU.findMany.mockResolvedValueOnce([]);
      mockPrisma.outlet.findMany.mockResolvedValueOnce([
        {
          id: OUTLET_ID,
          name: "Viceroy Nyeri",
          territoryId: TERRITORY_ID,
          assignedRepId: REP_ID,
          territory: { regionId: REGION_A_ID },
        },
      ]);
      mockPrisma.target.upsert.mockResolvedValue({ id: "t-1" });
      mockPrisma.dealerMonthlyPerformance.upsert.mockResolvedValue({ id: "dp-1" });
      mockPrisma.outlet.update.mockResolvedValueOnce({ id: OUTLET_ID });
      mockPrisma.target.findMany.mockResolvedValueOnce([]);
      mockPrisma.dealerMonthlyPerformance.findMany.mockResolvedValueOnce([]);
      mockPrisma.user.deleteMany.mockResolvedValueOnce({ count: 0 });
      mockPrisma.outlet.deleteMany.mockResolvedValueOnce({ count: 1 });

      const adminToken = makeToken({ id: ADMIN_ID, role: "admin" });
      const importRes = await request(app)
        .post("/import/legacy-data")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          reconcile: true,
          repData: [
            {
              Region: "Central",
              Territory: "Nyeri/Kirinyaga/Embu",
              Rep: "Florence Ngishu",
              Year: 2026,
              Month: 11,
              Target: 5000,
              Actual: 3332,
            },
          ],
          dealerData: [
            {
              Region: "Central",
              Territory: "Nyeri/Kirinyaga/Embu",
              Rep: "Florence Ngishu",
              Distributor: "Viceroy Nyeri",
              Year: 2026,
              Month: 11,
              Target: 1000,
              Actual: 1155,
            },
          ],
        });

      expect(importRes.status).toBe(201);
      expect(mockPrisma.outlet.create).not.toHaveBeenCalled();
      expect(mockPrisma.outlet.update).toHaveBeenCalledWith({
        where: { id: OUTLET_ID },
        data: { territoryId: TERRITORY_B_ID, assignedRepId: REP_ID },
      });
      expect(mockPrisma.outlet.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            outletType: "distributor",
            externalId: null,
          }),
        })
      );
    });

    it("returns distributor drill-down metrics & trends with RBAC enforcement", async () => {
      const csuiteToken = makeToken({ id: ADMIN_ID, role: "csuite" });
      mockPrisma.outlet.findUnique.mockResolvedValueOnce({
        id: OUTLET_ID,
        name: "Viceroy Nyeri",
        outletType: "distributor",
        assignedRepId: REP_ID,
        assignedRep: { id: REP_ID, name: "Florence Ngishu" },
        territory: {
          name: "Nyeri/Kirinyaga/Embu",
          regionId: REGION_A_ID,
          region: { id: REGION_A_ID, name: "Central" },
        },
      });
      mockPrisma.dealerMonthlyPerformance.findMany.mockResolvedValueOnce([
        {
          year: 2026,
          month: 10,
          target: "1000",
          actual: "900",
          repId: REP_ID,
          rep: { id: REP_ID, name: "Florence Ngishu" },
          territory: { name: "Nyeri/Kirinyaga/Embu" },
        },
        {
          year: 2026,
          month: 11,
          target: "1000",
          actual: "1155",
          repId: REP_ID,
          rep: { id: REP_ID, name: "Florence Ngishu" },
          territory: { name: "Nyeri/Kirinyaga/Embu" },
        },
      ]);
      mockPrisma.distributorCollectionMonthly.findMany.mockResolvedValueOnce([
        {
          year: 2026,
          month: 10,
          salesBilled: "100000",
          collectionsReceived: "90000",
          repId: REP_ID,
          rep: { id: REP_ID, name: "Florence Ngishu" },
          territory: { name: "Nyeri/Kirinyaga/Embu" },
        },
        {
          year: 2026,
          month: 11,
          salesBilled: "120000",
          collectionsReceived: "96000",
          repId: REP_ID,
          rep: { id: REP_ID, name: "Florence Ngishu" },
          territory: { name: "Nyeri/Kirinyaga/Embu" },
        },
      ]);

      const res = await request(app)
        .get(`/reports/distributor-detail/${OUTLET_ID}?year=2026&month=11`)
        .set("Authorization", `Bearer ${csuiteToken}`);

      expect(res.status).toBe(200);
      expect(res.body.distributor.name).toBe("Viceroy Nyeri");
      expect(res.body.distributor.activityStatus).toBe("active");
      expect(res.body.summary.mtd.salesActual).toBe(1155);
      expect(res.body.summary.qtd.salesActual).toBe(2055);
      expect(res.body.summary.mtd.collectionRate).toBeCloseTo(0.8);
      expect(res.body.summary.salesMomPct).toBeCloseTo((1155 - 900) / 900);
      expect(res.body.volumeTrends).toHaveLength(2);
      expect(res.body.collectionTrends).toHaveLength(2);
      expect(res.body.collectionTrends[1].collectionRatePct).toBe(80);
      expect(res.body.repHistory).toHaveLength(1);

      // Regional manager from another region gets 403
      const rmOtherToken = makeToken({
        id: ADMIN_ID,
        role: "regional_manager",
        regionId: REGION_B_ID,
      });
      mockPrisma.outlet.findUnique.mockResolvedValueOnce({
        id: OUTLET_ID,
        name: "Viceroy Nyeri",
        assignedRepId: REP_ID,
        territory: { name: "Nyeri", regionId: REGION_A_ID, region: { name: "Central" } },
      });
      const rmForbidden = await request(app)
        .get(`/reports/distributor-detail/${OUTLET_ID}?year=2026&month=11`)
        .set("Authorization", `Bearer ${rmOtherToken}`);
      expect(rmForbidden.status).toBe(403);

      // Unassigned rep with no history gets 403
      const otherRepToken = makeToken({ id: OTHER_REP_ID, role: "rep" });
      mockPrisma.outlet.findUnique.mockResolvedValueOnce({
        id: OUTLET_ID,
        name: "Viceroy Nyeri",
        assignedRepId: REP_ID,
        territory: { name: "Nyeri", regionId: REGION_A_ID, region: { name: "Central" } },
      });
      mockPrisma.dealerMonthlyPerformance.count.mockResolvedValueOnce(0);
      mockPrisma.distributorCollectionMonthly.count.mockResolvedValueOnce(0);
      const repForbidden = await request(app)
        .get(`/reports/distributor-detail/${OUTLET_ID}?year=2026&month=11`)
        .set("Authorization", `Bearer ${otherRepToken}`);
      expect(repForbidden.status).toBe(403);
    });
  });
});
