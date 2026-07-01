import { describe, expect, it } from "vitest";
import { calculateAttentionScore } from "@/lib/trendingStocks";

describe("calculateAttentionScore", () => {
  it("gives a higher score when volume and price movement increase", () => {
    const quiet = calculateAttentionScore({
      changePercent: 0.5,
      volume: 1_000_000,
      averageVolume: 1_000_000,
      marketCap: 100_000_000_000,
      themeBoost: 10
    });
    const active = calculateAttentionScore({
      changePercent: 6,
      volume: 4_000_000,
      averageVolume: 1_000_000,
      marketCap: 100_000_000_000,
      themeBoost: 10
    });

    expect(active).toBeGreaterThan(quiet);
  });

  it("keeps the calculation finite when optional market data is missing", () => {
    const score = calculateAttentionScore({
      changePercent: -3.2,
      volume: null,
      averageVolume: null,
      marketCap: null,
      themeBoost: 8
    });

    expect(Number.isFinite(score)).toBe(true);
    expect(score).toBeGreaterThan(0);
  });
});
