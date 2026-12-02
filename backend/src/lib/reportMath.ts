export type QuarterNumber = 1 | 2 | 3 | 4;

export interface QuarterInfo {
  quarter: QuarterNumber;
  startMonth: number;
  endMonth: number;
  baselineYear: number;
  baselineMonth: number;
}

export type CollectionActionTier =
  | "immediate_cod_only"
  | "urgent_tighten_credit"
  | "monitor"
  | "maintain"
  | "no_target";

export type DistributorActivityStatus = "active" | "at_risk" | "churned";

/**
 * Computes calendar quarter bounds and the QTD growth baseline month
 * matching the legacy monthly_report_proper.py convention (docs/DATA_DICTIONARY.md):
 * Q1 baseline = prior year Dec; Q2 = Mar; Q3 = Jun; Q4 = Sep.
 */
export function getQuarterInfo(year: number, month: number): QuarterInfo {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid month: ${month}. Must be an integer between 1 and 12.`);
  }

  const quarter = (Math.floor((month - 1) / 3) + 1) as QuarterNumber;
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;

  if (quarter === 1) {
    return {
      quarter,
      startMonth,
      endMonth,
      baselineYear: year - 1,
      baselineMonth: 12,
    };
  }

  return {
    quarter,
    startMonth,
    endMonth,
    baselineYear: year,
    baselineMonth: startMonth - 1,
  };
}

/**
 * Classifies a collection achievement ratio using the legacy Collections Action Plan thresholds:
 * < 50% -> immediate_cod_only, < 70% -> urgent_tighten_credit,
 * < 85% -> monitor, >= 85% -> maintain.
 */
export function classifyCollectionRate(rate: number | null): CollectionActionTier {
  if (rate === null || !Number.isFinite(rate)) return "no_target";
  if (rate < 0.5) return "immediate_cod_only";
  if (rate < 0.7) return "urgent_tighten_credit";
  if (rate < 0.85) return "monitor";
  return "maintain";
}

/**
 * Computes great-circle distance in kilometers between two WGS84 coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

/**
 * Classifies distributor purchase activity over a rolling 3-month window.
 */
export function classifyDistributorActivity(
  activeMonthsCount: number,
  activeThreshold = 2
): DistributorActivityStatus {
  if (activeMonthsCount >= activeThreshold) return "active";
  if (activeMonthsCount > 0) return "at_risk";
  return "churned";
}

export interface AppraisalMetricScore {
  points: number;
  rating: string;
}

/**
 * Maps QTD/period sales achievement ratio to points (0–32.5) and rating label,
 * matching scripts/monthly_report_generator.py Sheet 15.
 */
export function scoreSalesKpi(achievementPct: number | null): AppraisalMetricScore {
  if (achievementPct === null || !Number.isFinite(achievementPct)) {
    return { points: 0, rating: "Unsatisfactory" };
  }
  if (achievementPct >= 1.0) return { points: 32.5, rating: "Exceeds" };
  if (achievementPct >= 0.9) return { points: 28.0, rating: "Meets Expectations" };
  if (achievementPct >= 0.8) return { points: 24.0, rating: "Meets Expectations - Monitor" };
  if (achievementPct >= 0.7) return { points: 18.0, rating: "Below Expectations" };
  if (achievementPct >= 0.6) return { points: 17.9, rating: "Unsatisfactory" };
  return { points: 0.0, rating: "Unsatisfactory" };
}

/**
 * Maps collection rate ratio to points (0–32.5) and rating label,
 * matching scripts/monthly_report_generator.py Sheet 15.
 */
export function scoreCollectionRate(collectionRate: number | null): AppraisalMetricScore {
  if (collectionRate === null || !Number.isFinite(collectionRate)) {
    return { points: 0, rating: "Unsatisfactory" };
  }
  if (collectionRate >= 1.0) return { points: 32.5, rating: "Exceeds" };
  if (collectionRate >= 0.9) return { points: 28.0, rating: "Meets Expectations" };
  if (collectionRate >= 0.8) return { points: 24.0, rating: "Meets Expectations - Monitor" };
  if (collectionRate >= 0.7) return { points: 18.0, rating: "Below Expectations" };
  if (collectionRate >= 0.5) return { points: 17.9, rating: "Unsatisfactory" };
  return { points: 0.0, rating: "Unsatisfactory" };
}

/**
 * Maps active outlet growth from prior period to current period to points (0–15)
 * and rating label, matching scripts/monthly_report_generator.py Sheet 15.
 */
export function scoreOutletGrowth(
  currActive: number,
  priorActive: number
): AppraisalMetricScore & { growthPct: number | null } {
  if (priorActive <= 0) {
    if (currActive > 0) {
      return { points: 15, rating: "Outstanding", growthPct: null };
    }
    return { points: 0, rating: "Unsatisfactory", growthPct: 0 };
  }

  const growthPct = (currActive - priorActive) / priorActive;
  if (growthPct >= 0.08) return { points: 15, rating: "Outstanding", growthPct };
  if (growthPct >= 0.05) return { points: 10, rating: "Exceeds", growthPct };
  if (growthPct >= 0.03) return { points: 8, rating: "Meets Expectations", growthPct };
  if (growthPct >= 0.01) return { points: 5, rating: "Meets Expectations", growthPct };
  if (growthPct >= 0.0) return { points: 4, rating: "Below Expectations", growthPct };
  return { points: 0, rating: "Unsatisfactory", growthPct };
}

export function computeOverallAppraisal(
  salesPts: number,
  collectionPts: number,
  outletPts: number
): {
  totalScore: number;
  maxScore: number;
  scorePct: number;
  overallRating: string;
} {
  const maxScore = 80;
  const totalScore = Number((salesPts + collectionPts + outletPts).toFixed(1));
  const scorePct = totalScore / maxScore;
  const overallRating =
    scorePct >= 0.9
      ? "Exceeds"
      : scorePct >= 0.75
      ? "Meets Expectations"
      : scorePct >= 0.6
      ? "Below Expectations"
      : "Unsatisfactory";
  return { totalScore, maxScore, scorePct, overallRating };
}
