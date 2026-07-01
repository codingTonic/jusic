import { describe, expect, it } from "vitest";
import {
  getBidAskSpreadPercent,
  getEtfDataCoverage,
  getEtfSignalTone,
  getNavGapPercent,
  getTopHoldingConcentration
} from "@/lib/etfAnalysis";
import type { EtfProfile } from "@/types/stock";

const baseProfile: EtfProfile = {
  family: "Sample",
  category: "Large Blend",
  legalType: "ETF",
  totalAssets: 20_000_000_000,
  navPrice: 100,
  expenseRatio: 0.0009,
  dividendYield: 0.012,
  ytdReturn: 0.05,
  threeYearAverageReturn: null,
  fiveYearAverageReturn: null,
  beta3Year: null,
  annualHoldingsTurnover: null,
  fundInceptionDate: null,
  averageVolume: null,
  bid: 99.98,
  ask: 100.02,
  stockPosition: 0.98,
  bondPosition: 0,
  cashPosition: 0.02,
  otherPosition: null,
  topHoldings: [
    { symbol: "AAPL", name: "Apple", weightPercent: 0.07 },
    { symbol: "MSFT", name: "Microsoft", weightPercent: 0.06 },
    { symbol: "NVDA", name: "NVIDIA", weightPercent: 0.05 }
  ],
  sectorWeightings: [{ sector: "기술", weightPercent: 0.31 }]
};

describe("ETF analysis helpers", () => {
  it("calculates top holding concentration", () => {
    expect(getTopHoldingConcentration(baseProfile)).toBeCloseTo(0.18);
    expect(getTopHoldingConcentration(baseProfile, 2)).toBeCloseTo(0.13);
  });

  it("calculates bid-ask spread and NAV gap", () => {
    expect(getBidAskSpreadPercent(baseProfile, 100)).toBeCloseTo(0.0004);
    expect(getNavGapPercent(baseProfile, 102)).toBeCloseTo(0.02);
  });

  it("classifies ETF metric tones by beginner-friendly thresholds", () => {
    expect(getEtfSignalTone("expense", 0.0009)).toBe("positive");
    expect(getEtfSignalTone("assets", 500_000_000)).toBe("warning");
    expect(getEtfSignalTone("concentration", 0.55)).toBe("warning");
  });

  it("reports ETF data coverage and missing fields", () => {
    const coverage = getEtfDataCoverage({ ...baseProfile, sectorWeightings: [], bid: null, ask: null });

    expect(coverage.available).toBe(6);
    expect(coverage.total).toBe(8);
    expect(coverage.missingLabels).toEqual(["섹터 비중", "거래 스프레드"]);
  });
});
