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
  region?: { id: string; name: string } | null;
  territory?: { id: string; name: string } | null;
  active?: boolean;
}

export interface PeriodsResponse {
  periods: Array<{ year: number; month: number }>;
  latest: { year: number; month: number } | null;
}

export type MomSeverity = "significant" | "notable" | "normal";

export interface MomAnomalyRep {
  repId: string;
  repName: string;
  regionName: string | null;
  priorActual: number;
  currActual: number;
  momPct: number;
  severity: "significant" | "notable";
  reason: string;
}

export interface AchievementRow {
  repId?: string | null;
  repName?: string | null;
  region?: string | null;
  territory?: string | null;
  salesTarget: number;
  salesActual: number;
  achievementPct: number | null;
  collectionRate: number | null;
  priorActual?: number;
  momPct?: number | null;
  isMomAnomaly?: boolean;
  momSeverity?: MomSeverity;
  momReason?: string | null;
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

export interface RegionalMetricsSummary {
  regionName: string;
  repCount: number;
  salesTarget: number;
  salesActual: number;
  achievementPct: number | null;
  priorActual: number;
  momPct: number | null;
  isMomAnomaly?: boolean;
  momSeverity?: MomSeverity;
  momReason?: string | null;
  momAnomalyReps?: MomAnomalyRep[];
  qtdTarget: number;
  qtdActual: number;
  qtdAchievementPct: number | null;
  ytdTarget: number;
  ytdActual: number;
  ytdAchievementPct: number | null;
  salesBilledKes: number;
  collectionsKes: number;
  collectionRate: number | null;
  actionTier: CollectionActionTier;
  qtdSalesBilledKes: number;
  qtdCollectionsKes: number;
  qtdCollectionRate: number | null;
  qtdActionTier: CollectionActionTier;
  priorCollectionRate: number | null;
  collectionRateMomPct: number | null;
  collectionRateMomPts: number | null;
}

export interface RegionalComparisonRow extends RegionalMetricsSummary {
  regionId: string;
  isUserRegion: boolean;
}

export interface RegionalComparisonResponse {
  year: number;
  month: number;
  quarter: string;
  global: RegionalMetricsSummary;
  regions: RegionalComparisonRow[];
}

export interface RepLeaderboardRow {
  rank: number;
  repId: string;
  repName: string;
  region: string;
  territory: string;
  salesTarget: number;
  salesActual: number;
  achievementPct: number | null;
  qtdTarget: number;
  qtdActual: number;
  qtdAchievementPct: number | null;
  collectionRate: number | null;
  isCurrentUser: boolean;
}

export interface RepLeaderboardResponse {
  year: number;
  month: number;
  quarter: string;
  summary: {
    totalReps: number;
    avgAchievementPct: number | null;
    topAchievementPct: number | null;
    currentUserRank: number | null;
  };
  rows: RepLeaderboardRow[];
}

export interface RepDetailResponse {
  year: number;
  month: number;
  quarter: string;
  rep: {
    id: string;
    name: string;
    phone: string;
    region: string | null;
    territory: string | null;
  };
  summary: {
    baselinePeriod: { year: number; month: number; salesActual: number };
    mtd: PeriodRollup;
    qtd: PeriodRollup;
    ytd: PeriodRollup;
    priorMonth?: {
      year: number;
      month: number;
      salesActual: number;
      collectionRate: number | null;
    };
    salesMomPct?: number | null;
    isSalesMomAnomaly?: boolean;
    salesMomSeverity?: MomSeverity;
    salesMomReason?: string | null;
    collectionRateMomPct?: number | null;
    collectionRateMomPts?: number | null;
    collectionActionTier: CollectionActionTier;
    qtdCollectionActionTier?: CollectionActionTier;
  };
  skus: Array<{
    skuId: string;
    skuName: string;
    skuCode: string | null;
    uom: string;
    volume: number;
  }>;
  distributors: Array<{
    distributorId: string;
    distributorName: string;
    targetCases: number;
    actualCases: number;
    achievementPct: number | null;
    salesBilledKes: number;
    collectionsKes: number;
    collectionRate: number | null;
    activeMonthsCount?: number;
    activityStatus?: DistributorActivityStatus;
  }>;
  weeklySales: Array<{ week: number; sales: number }>;
  recentVisits: VisitRecord[];
}

export interface CollectionTrendPoint {
  year: number;
  month: number;
  label: string;
  salesBilledKes: number;
  collectionsKes: number;
  collectionRate: number | null;
  collectionRatePct: number | null;
}

export interface DistributorDetailResponse {
  year: number;
  month: number;
  quarter: string;
  distributor: {
    id: string;
    name: string;
    outletType: string;
    region: string;
    territory: string;
    assignedRepName: string | null;
    activeMonthsCount: number;
    activityStatus: DistributorActivityStatus;
  };
  summary: {
    baselinePeriod: { year: number; month: number; salesActual: number };
    mtd: PeriodRollup;
    qtd: PeriodRollup;
    ytd: PeriodRollup;
    priorMonth: {
      year: number;
      month: number;
      salesActual: number;
      collectionRate: number | null;
    };
    salesMomPct: number | null;
    isSalesMomAnomaly: boolean;
    salesMomSeverity: MomSeverity;
    salesMomReason: string | null;
    collectionRateMomPct: number | null;
    collectionRateMomPts: number | null;
    collectionActionTier: CollectionActionTier;
    qtdCollectionActionTier: CollectionActionTier;
  };
  volumeTrends: VolumeTrendPoint[];
  collectionTrends: CollectionTrendPoint[];
  repHistory: Array<{
    repId: string | null;
    repName: string;
    territoryName: string;
    firstPeriod: string;
    latestPeriod: string;
    totalCases: number;
    totalCollectionsKes: number;
  }>;
}

export interface ChurnRow {
  outletId: string;
  outletName: string;
  outletType: string;
  region: string;
  territory: string;
  targetCases: number;
  actualCases: number;
  achievementPct: number | null;
  salesBilledKes: number;
  collectionsKes: number;
  collectionRate: number | null;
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

export interface VolumeTrendPoint {
  year: number;
  month: number;
  label: string;
  actual: number;
  target: number;
  momPct: number | null;
}

export interface VolumeTrendsResponse {
  year: number;
  month: number;
  scopeLabel: string;
  points: VolumeTrendPoint[];
  collectionPoints?: CollectionTrendPoint[];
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
  salesBilled?: number | null;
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
  users?: Array<{
    id: string;
    name: string;
    role: UserRole;
    territoryId: string | null;
    active: boolean;
  }>;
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

export interface LiveSyncSummary {
  regionsCreated: number;
  territoriesCreated: number;
  repsCreated: number;
  targetsImported: number;
  skuVolumesImported: number;
  dealerPerformancesImported: number;
  collectionsImported: number;
  weeklySalesImported: number;
}

export interface LiveSyncStatus {
  autoSyncEnabled: boolean;
  watching: boolean;
  syncing: boolean;
  version: number;
  masterExcelPath: string | null;
  exists: boolean;
  lastFileModified: string | null;
  lastSyncedAt: string | null;
  lastTrigger: "startup" | "watch" | "manual" | null;
  lastError: string | null;
  lastSummary: LiveSyncSummary | null;
}

export interface SyncStatusResponse {
  masterExcelPath: string | null;
  exists: boolean;
  lastModified: string | null;
  autoSyncEnabled?: boolean;
  watching?: boolean;
  syncing?: boolean;
  version?: number;
  lastSyncedAt?: string | null;
  lastTrigger?: "startup" | "watch" | "manual" | null;
  lastError?: string | null;
  counts: {
    regions: number;
    territories: number;
    reps: number;
    skus: number;
    distributors: number;
    targets: number;
    skuMonthlyVolumes: number;
    dealerPerformances: number;
    distributorCollections: number;
    weeklySales: number;
  };
}

export interface AppraisalEntityRow {
  id: string | null;
  name: string;
  region: string | null;
  territory: string | null;
  salesTarget: number;
  salesActual: number;
  salesAchievementPct: number | null;
  salesPoints: number;
  salesRating: string;
  salesBilledKes: number;
  collectionsKes: number;
  collectionRate: number | null;
  collectionPoints: number;
  collectionRating: string;
  priorActiveOutlets: number;
  currActiveOutlets: number;
  outletGrowthPct: number | null;
  outletPoints: number;
  outletRating: string;
  totalScore: number;
  maxScore: number;
  scorePct: number;
  overallRating: string;
}

export interface AppraisalHistoryItem {
  periodType: "quarterly" | "yearly";
  year: number;
  quarter: number | null;
  label: string;
  isComplete: boolean;
  salesTarget: number;
  salesActual: number;
  salesAchievementPct: number | null;
  collectionRate: number | null;
  outletGrowthPct: number | null;
  totalScore: number;
  maxScore: number;
  scorePct: number;
  overallRating: string;
}

export interface AppraisalsResponse {
  periodType: "quarterly" | "yearly";
  selectedPeriod: {
    year: number;
    quarter: number | null;
    label: string;
    isComplete: boolean;
  };
  availableQuarters: Array<{
    year: number;
    quarter: number;
    label: string;
    monthsPresent: number[];
    isComplete: boolean;
  }>;
  availableYears: Array<{
    year: number;
    label: string;
    monthsPresent: number[];
    isComplete: boolean;
  }>;
  national: AppraisalEntityRow | null;
  regions: AppraisalEntityRow[];
  reps: AppraisalEntityRow[];
  history: AppraisalHistoryItem[];
}
