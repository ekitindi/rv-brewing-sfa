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
