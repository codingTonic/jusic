import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { getAiStockAnalysis } from "@/lib/gemini";
import type { StockData, ScoringResult } from "@/types/stock";

const dummyStock: StockData = {
  ticker: "TEST",
  companyName: "Test Company",
  exchange: "NASDAQ",
  sector: "Technology",
  industry: "Software",
  currency: "USD",
  price: 150,
  marketCap: 1500000000,
  dataDate: "2026-05-31",
  metrics: {
    per: 15,
    forwardPer: 13,
    pbr: 2,
    psr: 2,
    roe: 0.2,
    operatingMargin: 0.25,
    netMargin: 0.18,
    revenueGrowthYoY: 0.15,
    epsGrowthYoY: 0.18,
    fcfYield: 0.05,
    debtToEquity: 0.3,
    interestCoverage: 12,
    operatingCashFlow: 10000000,
    freeCashFlow: 8000000
  },
  historical: {
    revenue: [],
    operatingIncome: [],
    freeCashFlow: [],
    per: []
  },
  businessRisks: []
};

const dummyScoring: ScoringResult = {
  attractivenessScore: 80,
  riskScore: 25,
  qualityScore: 85,
  growthScore: 80,
  valuationScore: 75,
  cashflowScore: 90,
  financialSafetyScore: 95,
  rating: "우량 후보",
  positiveSignals: ["ROE가 높습니다."],
  riskSignals: ["뚜렷한 위험은 없습니다."],
  explanation: "정량 지표가 매우 뛰어납니다."
};

describe("getAiStockAnalysis", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("GEMINI_API_KEY가 없을 경우 null을 반환한다", async () => {
    delete process.env.GEMINI_API_KEY;
    // 모듈을 다시 로드하여 내부 상태(genAI)를 초기화할 수 있도록 합니다.
    const { getAiStockAnalysis: testGetAiStockAnalysis } = await import("./gemini");
    const result = await testGetAiStockAnalysis(dummyStock, dummyScoring);
    expect(result).toBeNull();
  });

  it("GEMINI_API_KEY가 없을 경우 가격 시나리오도 null을 반환한다", async () => {
    delete process.env.GEMINI_API_KEY;
    const { getAiPriceScenario: testGetAiPriceScenario } = await import("./gemini");
    const result = await testGetAiPriceScenario(dummyStock, dummyScoring);
    expect(result).toBeNull();
  });
});
