import { describe, expect, it } from "vitest";
import { buildScoreBacktest, type ScoreBacktestInput } from "@/lib/scoreBacktest";

const history = (values: number[]) =>
  values.map((value, index) => ({
    date: `2026-${String(index + 1).padStart(2, "0")}-01`,
    value
  }));

describe("buildScoreBacktest", () => {
  it("groups current score bands and calculates recent price performance", () => {
    const inputs: ScoreBacktestInput[] = [
      {
        ticker: "AAA",
        companyName: "AAA Inc.",
        attractivenessScore: 88,
        riskScore: 30,
        rating: "우량 후보",
        priceHistory: history([100, 110, 121, 133])
      },
      {
        ticker: "BBB",
        companyName: "BBB Inc.",
        attractivenessScore: 68,
        riskScore: 45,
        rating: "관찰 후보",
        priceHistory: history([100, 95, 90, 92])
      },
      {
        ticker: "CCC",
        companyName: "CCC Inc.",
        attractivenessScore: 35,
        riskScore: 80,
        rating: "고위험",
        priceHistory: history([100, 80, 70, 60])
      }
    ];

    const result = buildScoreBacktest(inputs, "AAA", 3);

    expect(result.currentSample?.ticker).toBe("AAA");
    expect(result.currentSample?.returnPercent).toBeCloseTo(0.33);
    expect(result.currentSample?.maxDrawdownPercent).toBe(0);
    expect(result.bandSummaries.find((band) => band.id === "80-100")?.count).toBe(1);
    expect(result.bandSummaries.find((band) => band.id === "0-39")?.averageReturnPercent).toBeCloseTo(-0.4);
    expect(result.scoreReturnCorrelation).toBeGreaterThan(0.9);
    expect(result.dataCoverage.usableSamples).toBe(3);
  });

  it("excludes samples without enough price history and reports limitations", () => {
    const result = buildScoreBacktest(
      [
        {
          ticker: "AAA",
          companyName: "AAA Inc.",
          attractivenessScore: 80,
          riskScore: 30,
          rating: "우량 후보",
          priceHistory: history([100])
        },
        {
          ticker: "BBB",
          companyName: "BBB Inc.",
          attractivenessScore: 55,
          riskScore: 50,
          rating: "중립",
          priceHistory: history([100, 105])
        }
      ],
      "AAA",
      12
    );

    expect(result.currentSample).toBeNull();
    expect(result.dataCoverage.usableSamples).toBe(1);
    expect(result.limitations.some((item) => item.includes("3개 미만"))).toBe(true);
  });
});
