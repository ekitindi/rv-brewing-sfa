CREATE TABLE "SkuMonthlyVolume" (
    "id" TEXT NOT NULL,
    "skuId" TEXT NOT NULL,
    "repId" TEXT,
    "regionId" TEXT,
    "territoryId" TEXT,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "volume" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SkuMonthlyVolume_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealerMonthlyPerformance" (
    "id" TEXT NOT NULL,
    "distributorId" TEXT NOT NULL,
    "repId" TEXT,
    "regionId" TEXT,
    "territoryId" TEXT,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "target" DECIMAL(12,2) NOT NULL,
    "actual" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealerMonthlyPerformance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DistributorCollectionMonthly" (
    "id" TEXT NOT NULL,
    "distributorId" TEXT NOT NULL,
    "repId" TEXT,
    "regionId" TEXT,
    "territoryId" TEXT,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "salesBilled" DECIMAL(12,2) NOT NULL,
    "collectionsReceived" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DistributorCollectionMonthly_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklySales" (
    "id" TEXT NOT NULL,
    "repId" TEXT NOT NULL,
    "regionId" TEXT,
    "territoryId" TEXT,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "sales" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklySales_pkey" PRIMARY KEY ("id")
);


-- CreateIndex
CREATE INDEX "SkuMonthlyVolume_regionId_year_month_idx" ON "SkuMonthlyVolume"("regionId", "year", "month");

-- CreateIndex
CREATE INDEX "SkuMonthlyVolume_year_month_idx" ON "SkuMonthlyVolume"("year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "SkuMonthlyVolume_repId_skuId_year_month_key" ON "SkuMonthlyVolume"("repId", "skuId", "year", "month");

-- CreateIndex
CREATE INDEX "DealerMonthlyPerformance_repId_year_month_idx" ON "DealerMonthlyPerformance"("repId", "year", "month");

-- CreateIndex
CREATE INDEX "DealerMonthlyPerformance_regionId_year_month_idx" ON "DealerMonthlyPerformance"("regionId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "DealerMonthlyPerformance_distributorId_year_month_key" ON "DealerMonthlyPerformance"("distributorId", "year", "month");

-- CreateIndex
CREATE INDEX "DistributorCollectionMonthly_repId_year_month_idx" ON "DistributorCollectionMonthly"("repId", "year", "month");

-- CreateIndex
CREATE INDEX "DistributorCollectionMonthly_regionId_year_month_idx" ON "DistributorCollectionMonthly"("regionId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "DistributorCollectionMonthly_distributorId_year_month_key" ON "DistributorCollectionMonthly"("distributorId", "year", "month");

-- CreateIndex
CREATE INDEX "WeeklySales_regionId_year_month_idx" ON "WeeklySales"("regionId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklySales_repId_year_month_week_key" ON "WeeklySales"("repId", "year", "month", "week");


-- AddForeignKey
ALTER TABLE "SkuMonthlyVolume" ADD CONSTRAINT "SkuMonthlyVolume_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkuMonthlyVolume" ADD CONSTRAINT "SkuMonthlyVolume_repId_fkey" FOREIGN KEY ("repId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkuMonthlyVolume" ADD CONSTRAINT "SkuMonthlyVolume_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkuMonthlyVolume" ADD CONSTRAINT "SkuMonthlyVolume_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealerMonthlyPerformance" ADD CONSTRAINT "DealerMonthlyPerformance_distributorId_fkey" FOREIGN KEY ("distributorId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealerMonthlyPerformance" ADD CONSTRAINT "DealerMonthlyPerformance_repId_fkey" FOREIGN KEY ("repId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealerMonthlyPerformance" ADD CONSTRAINT "DealerMonthlyPerformance_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealerMonthlyPerformance" ADD CONSTRAINT "DealerMonthlyPerformance_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DistributorCollectionMonthly" ADD CONSTRAINT "DistributorCollectionMonthly_distributorId_fkey" FOREIGN KEY ("distributorId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DistributorCollectionMonthly" ADD CONSTRAINT "DistributorCollectionMonthly_repId_fkey" FOREIGN KEY ("repId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DistributorCollectionMonthly" ADD CONSTRAINT "DistributorCollectionMonthly_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DistributorCollectionMonthly" ADD CONSTRAINT "DistributorCollectionMonthly_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklySales" ADD CONSTRAINT "WeeklySales_repId_fkey" FOREIGN KEY ("repId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklySales" ADD CONSTRAINT "WeeklySales_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklySales" ADD CONSTRAINT "WeeklySales_territoryId_fkey" FOREIGN KEY ("territoryId") REFERENCES "Territory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

