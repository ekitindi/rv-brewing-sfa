export type UserRole =
  | "rep"
  | "regional_manager"
  | "national_manager"
  | "csuite"
  | "admin";

export type CollectionActionTier =
  | "immediate_cod_only"
  | "urgent_tighten_credit"
  | "monitor"
  | "maintain"
  | "no_target";

export type DistributorActivityStatus = "active" | "at_risk" | "churned";

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: UserRole;
  regionId: string | null;
  territoryId: string | null;
  active?: boolean;
}

export interface AchievementRow {
  repName?: string | null;
  region?: string | null;
  territory?: string | null;
  salesTarget: number;
  salesActual: number;
  achievementPct: number | null;
  collectionRate: number | null;
}

export interface AchievementResponse {
  year: number;
  month: number;
  rows: AchievementRow[];
}

export interface PeriodRollup {
  salesTarget: number;
  salesActual: number;
  achievementPct: number | null;
  collectionTarget: number | null;
  collectionActual: number;
  collectionRate: number | null;
}

export interface ReportSummaryResponse {
  year: number;
  month: number;
  quarter: string;
  baselinePeriod: {
    year: number;
    month: number;
    salesActual: number;
  };
  mtd: PeriodRollup;
  qtd: PeriodRollup;
  ytd: PeriodRollup;
  collectionActionTier: CollectionActionTier;
}

export interface ChurnRow {
  outletId: string;
  outletName: string;
  outletType: string;
  region: string;
  territory: string;
  activeMonthsCount: number;
  deliveryCount: number;
  collectionCount: number;
  activityStatus: DistributorActivityStatus;
}

export interface ChurnResponse {
  year: number;
  month: number;
  windowStart: string;
  windowEnd: string;
  activeThreshold: number;
  rows: ChurnRow[];
}

export interface SkuSellthroughRow {
  skuId: string;
  skuName: string;
  skuCode: string | null;
  uom: string;
  totalBoxes: number;
  totalValue: number;
  deliveryCount: number;
}

export interface SkuSellthroughResponse {
  year: number;
  month: number;
  rows: SkuSellthroughRow[];
}

export interface CompetitorRollupRow {
  competitorBrand: string;
  observationCount: number;
  totalFacings: number;
  avgPriceObserved: number | null;
  latestPromoNote: string | null;
}

export interface CompetitorObservationRow {
  visitId: string;
  visitDatetime: string;
  outletName: string;
  region: string;
  territory: string;
  competitorBrand: string;
  competitorSku: string | null;
  shelfFacings: number;
  priceObserved: number | null;
  promoNotes: string | null;
}

export interface CompetitorIntelResponse {
  year: number;
  month: number;
  shareOfShelf: {
    totalOurFacings: number;
    totalFacings: number;
    avgSharePct: number | null;
    visitCount: number;
  };
  competitors: CompetitorRollupRow[];
  recentObservations: CompetitorObservationRow[];
}

export interface CoverageRow {
  outletId: string;
  outletName: string;
  outletType: string;
  region: string;
  territory: string;
  assignedRepName: string | null;
  visitsInPeriod: number;
  lastVisitAt: string | null;
  daysSinceLastVisit: number | null;
  overdue: boolean;
}

export interface CoverageResponse {
  year: number;
  month: number;
  summary: {
    totalOutlets: number;
    visitedInPeriod: number;
    coveragePct: number | null;
    overdueOutlets: number;
  };
  rows: CoverageRow[];
}

export interface CollectionSummaryResponse {
  totalCollected: number;
  count: number;
  byPaymentMethod: {
    cash: number;
    mpesa: number;
    cheque: number;
    bank_transfer: number;
  };
  collectionTarget: number | null;
  collectionRate: number | null;
  actionTier: CollectionActionTier;
}

export interface VisitRecord {
  id: string;
  visitDatetime: string;
  generalComments: string | null;
  outlet: { id: string; name: string };
  deliveries: Array<{
    id: string;
    boxesDelivered: string | number;
    lineTotal: string | number;
  }>;
}

export interface RegionRecord {
  id: string;
  name: string;
  territories: Array<{ id: string; name: string; regionId: string }>;
}

export interface SkuRecord {
  id: string;
  name: string;
  code: string | null;
  category: string | null;
  uom: string;
  unitPrice: number;
  active: boolean;
}

export interface TargetRecord {
  id: string;
  repId: string | null;
  regionId: string | null;
  territoryId: string | null;
  year: number;
  month: number;
  salesTarget: number;
  salesActual: number;
  collectionTarget: number | null;
  collectionActual: number | null;
  rep?: { id: string; name: string } | null;
  region?: { id: string; name: string } | null;
  territory?: { id: string; name: string } | null;
}
