import {
  classifyCollectionRate,
  classifyDistributorActivity,
  getQuarterInfo,
  haversineDistanceKm,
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
});
