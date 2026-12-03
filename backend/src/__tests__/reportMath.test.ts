import {
  analyzeMomDrivers,
  buildAnomalyReps,
} from "../lib/momAnalysis";
import {
  classifyCollectionRate,
  classifyDistributorActivity,
  computeOverallAppraisal,
  getQuarterInfo,
  haversineDistanceKm,
  scoreCollectionRate,
  scoreOutletGrowth,
  scoreSalesKpi,
} from "../lib/reportMath";

describe("reportMath helpers", () => {
  describe("getQuarterInfo", () => {
    it("computes Q1 with prior-year December baseline", () => {
      expect(getQuarterInfo(2026, 2)).toEqual({
        quarter: 1,
        startMonth: 1,
        endMonth: 3,
        baselineYear: 2025,
        baselineMonth: 12,
      });
    });

    it("computes Q2, Q3, and Q4 baselines within the same year", () => {
      expect(getQuarterInfo(2026, 4)).toEqual({
        quarter: 2,
        startMonth: 4,
        endMonth: 6,
        baselineYear: 2026,
        baselineMonth: 3,
      });
      expect(getQuarterInfo(2026, 8)).toEqual({
        quarter: 3,
        startMonth: 7,
        endMonth: 9,
        baselineYear: 2026,
        baselineMonth: 6,
      });
      expect(getQuarterInfo(2026, 12)).toEqual({
        quarter: 4,
        startMonth: 10,
        endMonth: 12,
        baselineYear: 2026,
        baselineMonth: 9,
      });
    });

    it("throws on invalid month", () => {
      expect(() => getQuarterInfo(2026, 13)).toThrow(RangeError);
    });
  });

  describe("classifyCollectionRate", () => {
    it("matches legacy action plan thresholds", () => {
      expect(classifyCollectionRate(null)).toBe("no_target");
      expect(classifyCollectionRate(0.49)).toBe("immediate_cod_only");
      expect(classifyCollectionRate(0.5)).toBe("urgent_tighten_credit");
      expect(classifyCollectionRate(0.69)).toBe("urgent_tighten_credit");
      expect(classifyCollectionRate(0.7)).toBe("monitor");
      expect(classifyCollectionRate(0.84)).toBe("monitor");
      expect(classifyCollectionRate(0.85)).toBe("maintain");
    });
  });

  describe("haversineDistanceKm", () => {
    it("computes zero for identical coordinates and accurate Nairobi-Westlands distance", () => {
      expect(haversineDistanceKm(-1.286389, 36.817223, -1.286389, 36.817223)).toBeCloseTo(
        0,
        6
      );
      // Nairobi CBD (-1.286389, 36.817223) to Westlands (-1.264793, 36.804901) ~ 2.76 km
      const dist = haversineDistanceKm(-1.286389, 36.817223, -1.264793, 36.804901);
      expect(dist).toBeGreaterThan(2.5);
      expect(dist).toBeLessThan(3.1);
    });
  });

  describe("classifyDistributorActivity", () => {
    it("classifies active, at_risk, and churned", () => {
      expect(classifyDistributorActivity(2, 2)).toBe("active");
      expect(classifyDistributorActivity(3, 2)).toBe("active");
      expect(classifyDistributorActivity(1, 2)).toBe("at_risk");
      expect(classifyDistributorActivity(0, 2)).toBe("churned");
    });
  });

  describe("appraisal scoring helpers", () => {
    it("scores sales KPI thresholds accurately", () => {
      expect(scoreSalesKpi(null)).toEqual({ points: 0, rating: "Unsatisfactory" });
      expect(scoreSalesKpi(1.05)).toEqual({ points: 32.5, rating: "Exceeds" });
      expect(scoreSalesKpi(0.92)).toEqual({ points: 28.0, rating: "Meets Expectations" });
      expect(scoreSalesKpi(0.83)).toEqual({ points: 24.0, rating: "Meets Expectations - Monitor" });
      expect(scoreSalesKpi(0.75)).toEqual({ points: 18.0, rating: "Below Expectations" });
      expect(scoreSalesKpi(0.62)).toEqual({ points: 17.9, rating: "Unsatisfactory" });
      expect(scoreSalesKpi(0.45)).toEqual({ points: 0.0, rating: "Unsatisfactory" });
    });

    it("scores collection rate thresholds accurately", () => {
      expect(scoreCollectionRate(1.0)).toEqual({ points: 32.5, rating: "Exceeds" });
      expect(scoreCollectionRate(0.91)).toEqual({ points: 28.0, rating: "Meets Expectations" });
      expect(scoreCollectionRate(0.85)).toEqual({ points: 24.0, rating: "Meets Expectations - Monitor" });
      expect(scoreCollectionRate(0.72)).toEqual({ points: 18.0, rating: "Below Expectations" });
      expect(scoreCollectionRate(0.55)).toEqual({ points: 17.9, rating: "Unsatisfactory" });
      expect(scoreCollectionRate(0.4)).toEqual({ points: 0.0, rating: "Unsatisfactory" });
    });

    it("scores outlet growth and overall appraisal band", () => {
      expect(scoreOutletGrowth(5, 0)).toEqual({ points: 15, rating: "Outstanding", growthPct: null });
      expect(scoreOutletGrowth(108, 100).points).toBe(15);
      expect(scoreOutletGrowth(106, 100).points).toBe(10);
      expect(scoreOutletGrowth(103, 100).points).toBe(8);
      expect(scoreOutletGrowth(101, 100).points).toBe(5);
      expect(scoreOutletGrowth(100, 100).points).toBe(4);
      expect(scoreOutletGrowth(95, 100).points).toBe(0);

      expect(computeOverallAppraisal(32.5, 28, 15)).toEqual({
        totalScore: 75.5,
        maxScore: 80,
        scorePct: 75.5 / 80,
        overallRating: "Exceeds",
      });
      expect(computeOverallAppraisal(24, 24, 15).overallRating).toBe("Meets Expectations");
      expect(computeOverallAppraisal(18, 18, 15).overallRating).toBe("Below Expectations");
      expect(computeOverallAppraisal(17.9, 17.9, 4).overallRating).toBe("Unsatisfactory");
    });
  });

  describe("MoM anomaly & driver analysis", () => {
    it("flags >35% decline with lost distributor and SKU driver", () => {
      const result = analyzeMomDrivers({
        priorActual: 6130,
        currActual: 3332,
        priorDealers: new Map([
          ["Viceroy Nyeri", 2200],
          ["Pama Wines", 1500],
        ]),
        currDealers: new Map([["Viceroy Nyeri", 1200]]),
        priorSkus: new Map([["STAR ICE #1", 3200]]),
        currSkus: new Map([["STAR ICE #1", 2082]]),
        includeRepNames: false,
      });

      expect(result.isAnomaly).toBe(true);
      expect(result.severity).toBe("notable");
      expect(result.reason).toContain("Notable (>35%)");
      expect(result.reason).toContain("Lost Pama Wines");
      expect(result.reason).toContain("STAR ICE #1 down");
    });

    it("flags >60% spike as significant and includes rep leader when enabled", () => {
      const result = analyzeMomDrivers({
        priorActual: 2828,
        currActual: 5276,
        priorDealers: new Map([["Alpha Dist", 1000]]),
        currDealers: new Map([
          ["Alpha Dist", 1500],
          ["Beta Wines", 1900],
        ]),
        repDeltas: [
          { repId: "r1", repName: "Agnes Wambui", priorActual: 2828, currActual: 5276 },
        ],
        includeRepNames: true,
      });

      expect(result.isAnomaly).toBe(true);
      expect(result.severity).toBe("significant");
      expect(result.reason).toContain("Significant (>60%)");
      expect(result.reason).toContain("Agnes Wambui");
      expect(result.reason).toContain("Gained Beta Wines");
    });

    it("builds anomaly rep list only for swings exceeding ±35% with >500 prior cases", () => {
      const repMap = new Map([
        ["r1", { repName: "Rep Spike", regionName: "Central", priorActual: 1000, currActual: 1650 }],
        ["r2", { repName: "Rep SmallPrior", regionName: "Central", priorActual: 300, currActual: 900 }],
        ["r3", { repName: "Rep Normal", regionName: "Central", priorActual: 5000, currActual: 4500 }],
      ]);

      const anomalies = buildAnomalyReps({
        repMap,
        priorDealersByRep: new Map(),
        currDealersByRep: new Map(),
        priorSkusByRep: new Map(),
        currSkusByRep: new Map(),
      });

      expect(anomalies).toHaveLength(1);
      expect(anomalies[0].repName).toBe("Rep Spike");
      expect(anomalies[0].severity).toBe("significant");
    });
  });
});
