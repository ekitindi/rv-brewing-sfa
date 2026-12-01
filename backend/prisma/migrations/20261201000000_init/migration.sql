-- CreateEnum
CREATE TYPE "Role" AS ENUM ('rep', 'regional_manager', 'national_manager', 'csuite', 'admin');

-- CreateEnum
CREATE TYPE "OutletType" AS ENUM ('bar', 'retail', 'wholesale', 'restaurant', 'distributor', 'other');

-- CreateEnum
CREATE TYPE "OutletStatus" AS ENUM ('active', 'dormant', 'closed');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('cash', 'mpesa', 'cheque', 'bank_transfer');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('pending', 'synced', 'conflict', 'failed');

-- CreateEnum
CREATE TYPE "ErpSyncStatus" AS ENUM ('not_synced', 'pending', 'synced', 'failed', 'conflict');

-- CreateEnum
CREATE TYPE "ErpSyncDirection" AS ENUM ('outbound', 'inbound');

-- CreateTable
CREATE TABLE "Region" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "externalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Territory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "externalId" TEXT,
    "regionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Territory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "externalId" TEXT,
    "regionId" TEXT,
    "territoryId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Outlet" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ownerContactName" TEXT,
    "phone" TEXT,
    "outletType" "OutletType" NOT NULL DEFAULT 'retail',
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "territoryId" TEXT NOT NULL,
    "assignedRepId" TEXT,
    "parentOutletId" TEXT,
    "creditLimit" DECIMAL(12,2),
    "externalId" TEXT,
    "erpSyncStatus" "ErpSyncStatus" NOT NULL DEFAULT 'not_synced',
    "erpSyncedAt" TIMESTAMP(3),
    "dateOnboarded" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "OutletStatus" NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Outlet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Visit" (
    "id" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "repId" TEXT NOT NULL,
    "visitDatetime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gpsLat" DECIMAL(9,6),
    "gpsLng" DECIMAL(9,6),
    "generalComments" TEXT,
    "externalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Visit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetitorObservation" (
    "id" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "competitorBrand" TEXT NOT NULL,
    "competitorSku" TEXT,
    "shelfFacings" INTEGER NOT NULL DEFAULT 0,
    "priceObserved" DECIMAL(10,2),
    "promoNotes" TEXT,

    CONSTRAINT "CompetitorObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShareOfShelf" (
    "id" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "ourFacings" INTEGER NOT NULL,
    "totalFacings" INTEGER NOT NULL,

    CONSTRAINT "ShareOfShelf_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SKU" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "category" TEXT,
    "uom" TEXT NOT NULL DEFAULT 'box',
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "externalId" TEXT,
    "erpSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SKU_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliverySKU" (
    "id" TEXT NOT NULL,
    "visitId" TEXT,
    "outletId" TEXT,
    "repId" TEXT,
    "skuId" TEXT NOT NULL,
    "boxesDelivered" DECIMAL(10,2) NOT NULL,
    "unitValue" DECIMAL(10,2) NOT NULL,
    "lineTotal" DECIMAL(12,2) NOT NULL,
    "deliveryDatetime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "orderReference" TEXT,
    "externalId" TEXT,
    "erpSyncStatus" "ErpSyncStatus" NOT NULL DEFAULT 'not_synced',
    "erpSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliverySKU_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Collection" (
    "id" TEXT NOT NULL,
    "outletId" TEXT,
    "distributorId" TEXT,
    "repId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'KES',
    "paymentMethod" "PaymentMethod" NOT NULL,
    "collectionDatetime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "referenceNumber" TEXT,
    "notes" TEXT,
    "externalId" TEXT,
    "erpSyncStatus" "ErpSyncStatus" NOT NULL DEFAULT 'not_synced',
    "erpSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Target" (
    "id" TEXT NOT NULL,
    "repId" TEXT,
    "regionId" TEXT,
    "territoryId" TEXT,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "salesTarget" DECIMAL(12,2) NOT NULL,
    "salesActual" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "collectionTarget" DECIMAL(12,2),
    "collectionActual" DECIMAL(12,2) DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Target_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncLog" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "SyncStatus" NOT NULL DEFAULT 'pending',

    CONSTRAINT "SyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ErpSyncJob" (
    "id" TEXT NOT NULL,
    "direction" "ErpSyncDirection" NOT NULL DEFAULT 'outbound',
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "odooModel" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "payload" JSONB,
    "status" "ErpSyncStatus" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "externalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "ErpSyncJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Region_name_key" ON "Region"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Region_externalId_key" ON "Region"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Territory_externalId_key" ON "Territory"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Territory_name_regionId_key" ON "Territory"("name", "regionId");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_externalId_key" ON "User"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Outlet_externalId_key" ON "Outlet"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Visit_externalId_key" ON "Visit"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "ShareOfShelf_visitId_key" ON "ShareOfShelf"("visitId");

-- CreateIndex
CREATE UNIQUE INDEX "SKU_name_key" ON "SKU"("name");

-- CreateIndex
CREATE UNIQUE INDEX "SKU_code_key" ON "SKU"("code");

-- CreateIndex
CREATE UNIQUE INDEX "SKU_externalId_key" ON "SKU"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliverySKU_externalId_key" ON "DeliverySKU"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Collection_externalId_key" ON "Collection"("externalId");

-- CreateIndex
CREATE INDEX "Target_regionId_year_month_idx" ON "Target"("regionId", "year", "month");

-- CreateIndex
CREATE INDEX "Target_territoryId_year_month_idx" ON "Target"("territoryId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "Target_repId_year_month_key" ON "Target"("repId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "ErpSyncJob_idempotencyKey_key" ON "ErpSyncJob"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ErpSyncJob_status_createdAt_idx" ON "ErpSyncJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ErpSyncJob_entityType_entityId_idx" ON "ErpSyncJob"("entityType", "entityId");

-- AddForeignKey
ALTER TABLE "Territory" ADD CONSTRAINT "Territory_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Outlet" ADD CONSTRAINT "Outlet_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Outlet" ADD CONSTRAINT "Outlet_assignedRepId_fkey" FOREIGN KEY ("assignedRepId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Outlet" ADD CONSTRAINT "Outlet_parentOutletId_fkey" FOREIGN KEY ("parentOutletId") REFERENCES "Outlet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visit" ADD CONSTRAINT "Visit_repId_fkey" FOREIGN KEY ("repId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompetitorObservation" ADD CONSTRAINT "CompetitorObservation_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareOfShelf" ADD CONSTRAINT "ShareOfShelf_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliverySKU" ADD CONSTRAINT "DeliverySKU_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "Visit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliverySKU" ADD CONSTRAINT "DeliverySKU_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliverySKU" ADD CONSTRAINT "DeliverySKU_repId_fkey" FOREIGN KEY ("repId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliverySKU" ADD CONSTRAINT "DeliverySKU_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Collection" ADD CONSTRAINT "Collection_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Collection" ADD CONSTRAINT "Collection_distributorId_fkey" FOREIGN KEY ("distributorId") REFERENCES "Outlet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Collection" ADD CONSTRAINT "Collection_repId_fkey" FOREIGN KEY ("repId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Target" ADD CONSTRAINT "Target_repId_fkey" FOREIGN KEY ("repId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Target" ADD CONSTRAINT "Target_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Target" ADD CONSTRAINT "Target_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncLog" ADD CONSTRAINT "SyncLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

