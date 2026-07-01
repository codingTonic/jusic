import { describe, expect, it } from "vitest";
import { buildPeerValuationBenchmark, calculateStockScore } from "@/lib/scoring";
import type { StockMetrics } from "@/types/stock";

const baseMetrics: StockMetrics = {
  per: 15,
  forwardPer: 14,
  pbr: 2,
  psr: 2,
  roe: 0.22,
  operatingMargin: 0.28,
  netMargin: 0.2,
  revenueGrowthYoY: 0.18,
  epsGrowthYoY: 0.2,
  fcfYield: 0.05,
  debtToEquity: 0.4,
  interestCoverage: 10,
  operatingCashFlow: 100,
  freeCashFlow: 80
};

describe("calculateStockScore", () => {
  it("우량 후보 판정을 반환한다", () => {
    const result = calculateStockScore({
      metrics: {
        ...baseMetrics,
        roe: 0.3,
        operatingMargin: 0.32,
        revenueGrowthYoY: 0.25,
        epsGrowthYoY: 0.25,
        per: 16,
        psr: 2.5,
        fcfYield: 0.07,
        debtToEquity: 0.2
      },
      businessRisks: []
    });

    expect(result.rating).toBe("우량 후보");
    expect(result.attractivenessScore).toBeGreaterThanOrEqual(75);
    expect(result.riskScore).toBeLessThanOrEqual(45);
  });

  it("고위험 판정을 반환한다", () => {
    const result = calculateStockScore({
      metrics: {
        ...baseMetrics,
        per: 95,
        psr: 14,
        fcfYield: 0.005,
        freeCashFlow: -20,
        operatingCashFlow: 10,
        debtToEquity: 2.4,
        interestCoverage: 1.4,
        roe: -0.04,
        operatingMargin: -0.02
      },
      businessRisks: ["마진 압박", "경쟁 심화", "규제 리스크", "수요 둔화"]
    });

    expect(result.rating).toBe("고위험");
    expect(result.riskScore).toBeGreaterThanOrEqual(75);
  });

  it("FCF가 음수이면 위험도가 상승한다", () => {
    const positiveFcf = calculateStockScore({ metrics: baseMetrics, businessRisks: [] });
    const negativeFcf = calculateStockScore({
      metrics: {
        ...baseMetrics,
        freeCashFlow: -10
      },
      businessRisks: []
    });

    expect(negativeFcf.riskScore).toBeGreaterThan(positiveFcf.riskScore);
    expect(negativeFcf.riskSignals).toContain("FCF가 음수입니다.");
  });

  it("PER과 PSR이 높으면 밸류에이션 점수가 낮아진다", () => {
    const reasonable = calculateStockScore({ metrics: baseMetrics, businessRisks: [] });
    const expensive = calculateStockScore({
      metrics: {
        ...baseMetrics,
        per: 75,
        psr: 13,
        fcfYield: 0.01
      },
      businessRisks: []
    });

    expect(expensive.valuationScore).toBeLessThan(reasonable.valuationScore);
    expect(expensive.riskSignals).toContain("Trailing PER이 높아 밸류에이션 부담이 있습니다.");
    expect(expensive.riskSignals).toContain("PSR이 높아 매출 대비 가격 부담이 있습니다.");
  });

  it("위험도는 0~100 사이로 clamp된다", () => {
    const result = calculateStockScore({
      metrics: {
        ...baseMetrics,
        per: 200,
        psr: 30,
        fcfYield: -0.04,
        revenueGrowthYoY: -0.2,
        epsGrowthYoY: -0.3,
        operatingCashFlow: -50,
        freeCashFlow: -60,
        debtToEquity: 5,
        interestCoverage: 0.5
      },
      businessRisks: Array.from({ length: 12 }, (_, index) => `리스크 ${index + 1}`)
    });

    expect(result.riskScore).toBeGreaterThanOrEqual(0);
    expect(result.riskScore).toBeLessThanOrEqual(100);
  });

  it("동종업계 대비 비싼 밸류에이션이면 점수를 낮춘다", () => {
    const baseResult = calculateStockScore({ metrics: baseMetrics, businessRisks: [] });
    const peerBenchmark = buildPeerValuationBenchmark([
      { ...baseMetrics, per: 10, psr: 1.2, fcfYield: 0.08, revenueGrowthYoY: 0.2 },
      { ...baseMetrics, per: 12, psr: 1.5, fcfYield: 0.07, revenueGrowthYoY: 0.18 },
      { ...baseMetrics, per: 14, psr: 1.8, fcfYield: 0.06, revenueGrowthYoY: 0.16 }
    ]);
    const adjustedResult = calculateStockScore({
      metrics: {
        ...baseMetrics,
        per: 35,
        psr: 8,
        fcfYield: 0.01,
        revenueGrowthYoY: 0.08
      },
      businessRisks: [],
      peerBenchmark
    });

    expect(adjustedResult.valuationScore).toBeLessThan(baseResult.valuationScore);
    expect(adjustedResult.peerValuationAdjustment?.delta).toBeLessThan(0);
    expect(adjustedResult.riskSignals.some((signal) => signal.includes("동종업계 중앙값"))).toBe(true);
  });

  it("동종업계 대비 저렴하고 현금흐름이 좋으면 점수를 높인다", () => {
    const targetMetrics = {
      ...baseMetrics,
      per: 12,
      psr: 1.5,
      fcfYield: 0.08,
      revenueGrowthYoY: 0.24
    };
    const baseResult = calculateStockScore({ metrics: targetMetrics, businessRisks: [] });
    const peerBenchmark = buildPeerValuationBenchmark([
      { ...baseMetrics, per: 28, psr: 5, fcfYield: 0.03, revenueGrowthYoY: 0.12 },
      { ...baseMetrics, per: 32, psr: 6, fcfYield: 0.025, revenueGrowthYoY: 0.1 },
      { ...baseMetrics, per: 35, psr: 7, fcfYield: 0.02, revenueGrowthYoY: 0.08 }
    ]);
    const adjustedResult = calculateStockScore({
      metrics: targetMetrics,
      businessRisks: [],
      peerBenchmark
    });

    expect(adjustedResult.valuationScore).toBeGreaterThan(baseResult.valuationScore);
    expect(adjustedResult.peerValuationAdjustment?.delta).toBeGreaterThan(0);
    expect(adjustedResult.positiveSignals.some((signal) => signal.includes("동종업계 중앙값"))).toBe(true);
  });

  it("Trailing PER가 없으면 Forward PER를 밸류에이션 보완값으로 사용한다", () => {
    const result = calculateStockScore({
      metrics: {
        ...baseMetrics,
        per: null,
        forwardPer: 18
      },
      businessRisks: []
    });

    expect(result.valuationScore).toBeGreaterThan(0);
    expect(result.riskSignals).not.toContain("Forward PER이 높아 밸류에이션 부담이 있습니다.");
  });

  it("투자 매력도 점수 분해를 반환한다", () => {
    const result = calculateStockScore({ metrics: baseMetrics, businessRisks: [] });
    const breakdown = result.scoreBreakdown?.attractiveness;

    expect(breakdown?.finalScore).toBe(result.attractivenessScore);
    expect(breakdown?.items.map((item) => item.label)).toEqual(["수익성", "성장성", "밸류에이션", "현금흐름", "재무 안정성"]);
    expect(breakdown?.items.reduce((sum, item) => sum + item.impact, 0)).toBeCloseTo(result.attractivenessScore, 0);
    expect(breakdown?.metricImpacts.some((item) => item.label === "ROE")).toBe(true);
  });

  it("위험도 상승 조건을 점수 분해에 포함한다", () => {
    const result = calculateStockScore({
      metrics: {
        ...baseMetrics,
        per: 90,
        psr: 15,
        freeCashFlow: -10,
        debtToEquity: 2.8
      },
      businessRisks: ["수요 둔화"]
    });
    const riskItems = result.scoreBreakdown?.risk.items ?? [];

    expect(result.scoreBreakdown?.risk.baseScore).toBe(50);
    expect(result.scoreBreakdown?.risk.finalScore).toBe(result.riskScore);
    expect(riskItems.some((item) => item.label === "FCF 음수" && item.impact > 0 && item.tone === "negative")).toBe(true);
    expect(riskItems.some((item) => item.label === "사업 리스크" && item.value === "1건")).toBe(true);
  });

  it("동종업계 보정 영향을 점수 분해에 포함한다", () => {
    const peerBenchmark = buildPeerValuationBenchmark([
      { ...baseMetrics, per: 10, psr: 1.2, fcfYield: 0.08, revenueGrowthYoY: 0.2 },
      { ...baseMetrics, per: 12, psr: 1.5, fcfYield: 0.07, revenueGrowthYoY: 0.18 },
      { ...baseMetrics, per: 14, psr: 1.8, fcfYield: 0.06, revenueGrowthYoY: 0.16 }
    ]);
    const result = calculateStockScore({
      metrics: {
        ...baseMetrics,
        per: 35,
        psr: 8,
        fcfYield: 0.01,
        revenueGrowthYoY: 0.08
      },
      businessRisks: [],
      peerBenchmark
    });

    expect(result.peerValuationAdjustment?.delta).toBeLessThan(0);
    expect(result.scoreBreakdown?.attractiveness.metricImpacts.some((item) => item.label === "동종업계 보정")).toBe(true);
  });
});
