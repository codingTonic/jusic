import { describe, expect, it } from "vitest";
import {
  buildFxSummary,
  buildRebalancePlan,
  buildPortfolioAlerts,
  buildCurrencySummaries,
  buildHoldingAllocations,
  buildPortfolioHeatmapGroups,
  buildPortfolioMonitoringItems,
  buildPortfolioRiskProfile,
  buildPortfolioRows,
  buildRiskWatchItems,
  mergePortfolioHoldings,
  buildSectorAllocations,
  parseStoredPortfolioWorkspace,
  updateActivePortfolioHoldings
} from "@/components/PortfolioHoldingsManager";
import type { PortfolioHolding } from "@/types/portfolio";

const baseHolding = {
  memo: "",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z"
};

const equitySnapshotDefaults = {
  assetType: "equity" as const,
  isScoringApplicable: true
};

describe("portfolio workspace storage", () => {
  it("migrates legacy holdings into the default portfolio", () => {
    const legacyHoldings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "nvda",
        ticker: "nvda",
        quantity: 2,
        averageBuyPrice: 100,
        currency: "USD"
      }
    ];

    const workspace = parseStoredPortfolioWorkspace(null, JSON.stringify(legacyHoldings));

    expect(workspace.portfolios).toHaveLength(1);
    expect(workspace.activePortfolioId).toBe(workspace.portfolios[0].id);
    expect(workspace.portfolios[0].name).toBe("기본 포트폴리오");
    expect(workspace.portfolios[0].holdings).toMatchObject([
      {
        id: "nvda",
        ticker: "NVDA",
        quantity: 2,
        averageBuyPrice: 100,
        currency: "USD"
      }
    ]);
  });

  it("normalizes workspace data and falls back to the first portfolio when the active id is invalid", () => {
    const workspace = parseStoredPortfolioWorkspace(
      JSON.stringify({
        activePortfolioId: "missing",
        portfolios: [
          {
            id: "long-term",
            name: "  장기   투자  ",
            holdings: [
              {
                ...baseHolding,
                id: "samsung",
                ticker: "005930.ks",
                quantity: 3,
                averageBuyPrice: 70000,
                currency: "KRW"
              }
            ]
          },
          {
            id: "short-term",
            name: "단기",
            holdings: []
          }
        ]
      })
    );

    expect(workspace.activePortfolioId).toBe("long-term");
    expect(workspace.portfolios.map((portfolio) => portfolio.name)).toEqual(["장기 투자", "단기"]);
    expect(workspace.portfolios[0].holdings[0].ticker).toBe("005930.KS");
  });

  it("updates only the active portfolio holdings", () => {
    const workspace = {
      activePortfolioId: "growth",
      portfolios: [
        {
          id: "income",
          name: "배당",
          holdings: [
            {
              ...baseHolding,
              id: "ko",
              ticker: "KO",
              quantity: 1,
              averageBuyPrice: 50,
              currency: "USD" as const
            }
          ],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z"
        },
        {
          id: "growth",
          name: "성장",
          holdings: [
            {
              ...baseHolding,
              id: "nvda",
              ticker: "NVDA",
              quantity: 1,
              averageBuyPrice: 100,
              currency: "USD" as const
            }
          ],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z"
        }
      ]
    };

    const nextWorkspace = updateActivePortfolioHoldings(workspace, (holdings) => [
      ...holdings,
      {
        ...baseHolding,
        id: "meta",
        ticker: "META",
        quantity: 1,
        averageBuyPrice: 200,
        currency: "USD"
      }
    ]);

    expect(nextWorkspace.activePortfolioId).toBe("growth");
    expect(nextWorkspace.portfolios.find((portfolio) => portfolio.id === "income")?.holdings.map((holding) => holding.ticker)).toEqual(["KO"]);
    expect(nextWorkspace.portfolios.find((portfolio) => portfolio.id === "growth")?.holdings.map((holding) => holding.ticker).sort()).toEqual([
      "META",
      "NVDA"
    ]);
  });

  it("merges imported holdings by ticker without duplicating existing positions", () => {
    const currentHoldings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "nvda-existing",
        ticker: "NVDA",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      }
    ];
    const importedHoldings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "nvda-imported",
        ticker: "nvda",
        quantity: 2,
        averageBuyPrice: 120,
        currency: "USD",
        updatedAt: "2026-02-01T00:00:00.000Z"
      },
      {
        ...baseHolding,
        id: "samsung-imported",
        ticker: "005930.KS",
        quantity: 5,
        averageBuyPrice: 70000,
        currency: "KRW",
        updatedAt: "2026-02-01T00:00:00.000Z"
      }
    ];

    const result = mergePortfolioHoldings(currentHoldings, importedHoldings);

    expect(result.addedCount).toBe(1);
    expect(result.updatedCount).toBe(1);
    expect(result.holdings).toHaveLength(2);
    expect(result.holdings.find((holding) => holding.ticker === "NVDA")).toMatchObject({
      id: "nvda-existing",
      quantity: 2,
      averageBuyPrice: 120
    });
    expect(result.holdings.find((holding) => holding.ticker === "005930.KS")).toMatchObject({
      id: "samsung-imported",
      quantity: 5
    });
  });
});

describe("portfolio summary calculations", () => {
  it("calculates current value, gain/loss, return, and allocation by currency", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "nvda",
        ticker: "NVDA",
        quantity: 2,
        averageBuyPrice: 100,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "aapl",
        ticker: "AAPL",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "samsung",
        ticker: "005930.KS",
        quantity: 10,
        averageBuyPrice: 70000,
        currency: "KRW"
      }
    ];

    const rows = buildPortfolioRows(holdings, {
      NVDA: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "NVDA",
          companyName: "NVIDIA Corporation",
          sector: "Technology",
          industry: "Semiconductors",
          price: 150,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 72,
          riskScore: 62,
          positiveSignalCount: 2,
          riskSignalCount: 3,
          riskSignals: ["PER 부담", "PSR 부담", "FCF Yield 낮음"],
          monitoringItems: [
            {
              label: "PER 부담",
              category: "밸류에이션",
              priority: "높음",
              tone: "risk",
              current: "Trailing 30.00x",
              condition: "PER 확인",
              reason: "가격 부담 확인",
              nextCheck: "실적 발표 후",
              order: 3
            }
          ],
          dataDate: "2026-06-04"
        }
      },
      AAPL: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "AAPL",
          companyName: "Apple Inc.",
          sector: "Technology",
          industry: "Consumer Electronics",
          price: 100,
          currency: "USD",
          rating: "중립",
          attractivenessScore: 58,
          riskScore: 45,
          positiveSignalCount: 1,
          riskSignalCount: 1,
          riskSignals: ["성장 둔화"],
          monitoringItems: [
            {
              label: "매출 성장률 YoY",
              category: "성장성",
              priority: "중간",
              tone: "watch",
              current: "5.0%",
              condition: "성장률 확인",
              reason: "성장 둔화 확인",
              nextCheck: "분기 실적 발표 후",
              order: 1
            }
          ],
          dataDate: "2026-06-04"
        }
      },
      "005930.KS": {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "005930.KS",
          companyName: "삼성전자",
          sector: "Technology",
          industry: "Consumer Electronics",
          price: 80000,
          currency: "KRW",
          rating: "우량 후보",
          attractivenessScore: 82,
          riskScore: 35,
          positiveSignalCount: 3,
          riskSignalCount: 0,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      }
    });

    const nvdaRow = rows.find((row) => row.holding.ticker === "NVDA");
    expect(nvdaRow?.currentValue).toBe(300);
    expect(nvdaRow?.gainLoss).toBe(100);
    expect(nvdaRow?.gainLossPercent).toBe(50);
    expect(nvdaRow?.weightPercent).toBe(75);

    const summaries = buildCurrencySummaries(rows);
    const usdSummary = summaries.find((summary) => summary.currency === "USD");
    const krwSummary = summaries.find((summary) => summary.currency === "KRW");

    expect(usdSummary?.investedValue).toBe(300);
    expect(usdSummary?.currentValue).toBe(400);
    expect(usdSummary?.gainLoss).toBe(100);
    expect(usdSummary?.gainLossPercent).toBeCloseTo(33.3333, 4);
    expect(krwSummary?.currentValue).toBe(800000);
    expect(krwSummary?.gainLoss).toBe(100000);

    const holdingAllocations = buildHoldingAllocations(rows);
    expect(holdingAllocations.find((item) => item.label === "NVDA")?.percent).toBe(75);

    const sectorAllocations = buildSectorAllocations(rows);
    expect(sectorAllocations.find((item) => item.key === "USD-Technology")?.percent).toBe(100);
    expect(sectorAllocations.find((item) => item.key === "KRW-Technology")?.percent).toBe(100);

    const heatmapGroups = buildPortfolioHeatmapGroups(rows);
    const usdHeatmapGroup = heatmapGroups.find((group) => group.key === "USD-Technology");
    const krwHeatmapGroup = heatmapGroups.find((group) => group.key === "KRW-Technology");

    expect(usdHeatmapGroup?.percent).toBe(100);
    expect(usdHeatmapGroup?.tiles.map((tile) => tile.ticker)).toEqual(["NVDA", "AAPL"]);
    expect(usdHeatmapGroup?.tiles[0].weightPercent).toBe(75);
    expect(usdHeatmapGroup?.tiles[0].gainLossPercent).toBe(50);
    expect(krwHeatmapGroup?.tiles[0].ticker).toBe("005930.KS");

    const alerts = buildPortfolioAlerts(rows, {
      maxPositionWeightPercent: 30,
      lossAlertPercent: 10,
      riskScoreThreshold: 70,
      riskSignalCountThreshold: 3
    });

    expect(alerts.some((alert) => alert.ticker === "NVDA" && alert.title === "단일 종목 비중 초과")).toBe(true);
    expect(alerts.some((alert) => alert.ticker === "NVDA" && alert.title === "위험 신호 다수 감지")).toBe(true);
  });

  it("excludes currency mismatches from gain/loss while still showing current value", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "currency-mismatch",
        ticker: "NVDA",
        quantity: 1,
        averageBuyPrice: 100000,
        currency: "KRW"
      }
    ];

    const rows = buildPortfolioRows(holdings, {
      NVDA: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "NVDA",
          companyName: "NVIDIA Corporation",
          sector: "Technology",
          industry: "Semiconductors",
          price: 150,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 72,
          riskScore: 62,
          positiveSignalCount: 2,
          riskSignalCount: 3,
          riskSignals: ["PER 부담", "PSR 부담", "FCF Yield 낮음"],
          monitoringItems: [
            {
              label: "PER 부담",
              category: "밸류에이션",
              priority: "높음",
              tone: "risk",
              current: "Trailing 30.00x",
              condition: "PER 확인",
              reason: "가격 부담 확인",
              nextCheck: "실적 발표 후",
              order: 3
            }
          ],
          dataDate: "2026-06-04"
        }
      }
    });

    expect(rows[0].currentValue).toBe(150);
    expect(rows[0].currentCurrency).toBe("USD");
    expect(rows[0].isComparable).toBe(false);
    expect(rows[0].gainLoss).toBeNull();

    const krwSummary = buildCurrencySummaries(rows).find((summary) => summary.currency === "KRW");
    expect(krwSummary?.investedValue).toBe(100000);
    expect(krwSummary?.currentValue).toBe(0);
    expect(krwSummary?.gainLoss).toBeNull();
    expect(krwSummary?.issueCount).toBe(1);

    const alerts = buildPortfolioAlerts(rows);
    expect(alerts.some((alert) => alert.title === "매수 통화와 현재가 통화 불일치")).toBe(true);
  });

  it("splits KRW adjusted gain into stock gain and FX gain", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "nvda",
        ticker: "NVDA",
        quantity: 2,
        averageBuyPrice: 100,
        currency: "USD",
        averageFxRate: 1300
      },
      {
        ...baseHolding,
        id: "samsung",
        ticker: "005930.KS",
        quantity: 10,
        averageBuyPrice: 70000,
        currency: "KRW"
      }
    ];
    const rows = buildPortfolioRows(holdings, {
      NVDA: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "NVDA",
          companyName: "NVIDIA Corporation",
          sector: "Technology",
          industry: "Semiconductors",
          price: 150,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 72,
          riskScore: 62,
          positiveSignalCount: 2,
          riskSignalCount: 3,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      },
      "005930.KS": {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "005930.KS",
          companyName: "삼성전자",
          sector: "Technology",
          industry: "Consumer Electronics",
          price: 80000,
          currency: "KRW",
          rating: "우량 후보",
          attractivenessScore: 82,
          riskScore: 35,
          positiveSignalCount: 3,
          riskSignalCount: 0,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      }
    });

    const summary = buildFxSummary(rows, 1400);

    expect(summary?.totalCurrentValueKrw).toBe(1220000);
    expect(summary?.investedValueKrw).toBe(960000);
    expect(summary?.stockGainKrw).toBe(230000);
    expect(summary?.fxGainKrw).toBe(30000);
    expect(summary?.totalGainKrw).toBe(260000);
    expect(summary?.gainEligibleCount).toBe(2);
    expect(summary?.missingAverageFxCount).toBe(0);
  });

  it("converts USD current value but excludes FX breakdown without average buy FX rate", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "nvda",
        ticker: "NVDA",
        quantity: 2,
        averageBuyPrice: 100,
        currency: "USD"
      }
    ];
    const rows = buildPortfolioRows(holdings, {
      NVDA: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "NVDA",
          companyName: "NVIDIA Corporation",
          sector: "Technology",
          industry: "Semiconductors",
          price: 150,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 72,
          riskScore: 62,
          positiveSignalCount: 2,
          riskSignalCount: 3,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      }
    });

    const summary = buildFxSummary(rows, 1400);

    expect(summary?.totalCurrentValueKrw).toBe(420000);
    expect(summary?.usdCurrentValueKrw).toBe(420000);
    expect(summary?.investedValueKrw).toBe(0);
    expect(summary?.totalGainKrw).toBe(0);
    expect(summary?.gainEligibleCount).toBe(0);
    expect(summary?.missingAverageFxCount).toBe(1);
    expect(summary?.rows[0].totalGainKrw).toBeNull();
  });

  it("sorts portfolio risk watch items by diagnosis risk first", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "quality",
        ticker: "QUALITY",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "watch",
        ticker: "WATCH",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "risk",
        ticker: "RISK",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "low",
        ticker: "LOW",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      }
    ];

    const rows = buildPortfolioRows(holdings, {
      QUALITY: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "QUALITY",
          companyName: "Quality Inc.",
          sector: "Technology",
          industry: "Software",
          price: 100,
          currency: "USD",
          rating: "우량 후보",
          attractivenessScore: 85,
          riskScore: 20,
          positiveSignalCount: 4,
          riskSignalCount: 0,
          riskSignals: [],
          monitoringItems: [
            {
              label: "판정 경계",
              category: "종합",
              priority: "낮음",
              tone: "stable",
              current: "매력도 85점 / 위험도 20점",
              condition: "판정 확인",
              reason: "판정 경계 확인",
              nextCheck: "점수 카드가 바뀐 뒤",
              order: 0
            }
          ],
          dataDate: "2026-06-04"
        }
      },
      WATCH: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "WATCH",
          companyName: "Watch Inc.",
          sector: "Technology",
          industry: "Software",
          price: 100,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 65,
          riskScore: 55,
          positiveSignalCount: 2,
          riskSignalCount: 2,
          riskSignals: ["성장 둔화", "PER 부담"],
          monitoringItems: [
            {
              label: "매출 성장률 YoY",
              category: "성장성",
              priority: "중간",
              tone: "watch",
              current: "5.0%",
              condition: "성장률 확인",
              reason: "성장 둔화 확인",
              nextCheck: "분기 실적 발표 후",
              order: 1
            }
          ],
          dataDate: "2026-06-04"
        }
      },
      RISK: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "RISK",
          companyName: "Risk Inc.",
          sector: "Consumer",
          industry: "Retail",
          price: 100,
          currency: "USD",
          rating: "고위험",
          attractivenessScore: 35,
          riskScore: 82,
          positiveSignalCount: 0,
          riskSignalCount: 5,
          riskSignals: ["FCF 음수", "부채 부담", "성장 둔화", "PER 부담", "PSR 부담"],
          monitoringItems: [
            {
              label: "FCF와 FCF Yield",
              category: "현금흐름",
              priority: "높음",
              tone: "risk",
              current: "FCF -US$1.0억 / Yield -1.0%",
              condition: "FCF 확인",
              reason: "현금흐름 확인",
              nextCheck: "현금흐름표 업데이트 후",
              order: 5
            }
          ],
          dataDate: "2026-06-04"
        }
      },
      LOW: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "LOW",
          companyName: "Low Inc.",
          sector: "Consumer",
          industry: "Retail",
          price: 100,
          currency: "USD",
          rating: "매력 낮음",
          attractivenessScore: 42,
          riskScore: 60,
          positiveSignalCount: 1,
          riskSignalCount: 3,
          riskSignals: ["수익성 약화", "현금흐름 약화", "부채 부담"],
          monitoringItems: [
            {
              label: "부채와 이자 부담",
              category: "안정성",
              priority: "높음",
              tone: "risk",
              current: "부채비율 3.00x",
              condition: "부채 확인",
              reason: "안정성 확인",
              nextCheck: "부채 또는 이자비용 증가 시",
              order: 6
            }
          ],
          dataDate: "2026-06-04"
        }
      }
    });

    const riskWatchItems = buildRiskWatchItems(rows);

    expect(riskWatchItems).toHaveLength(3);
    expect(riskWatchItems.map((item) => item.row.holding.ticker)).toEqual(["RISK", "LOW", "WATCH"]);
  });

  it("collects portfolio monitoring checklist items by priority", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "high",
        ticker: "HIGH",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "medium",
        ticker: "MEDIUM",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      }
    ];

    const rows = buildPortfolioRows(holdings, {
      HIGH: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "HIGH",
          companyName: "High Priority Inc.",
          sector: "Technology",
          industry: "Software",
          price: 100,
          currency: "USD",
          rating: "고위험",
          attractivenessScore: 40,
          riskScore: 80,
          positiveSignalCount: 0,
          riskSignalCount: 4,
          riskSignals: ["현금흐름 약화"],
          monitoringItems: [
            {
              label: "FCF와 FCF Yield",
              category: "현금흐름",
              priority: "높음",
              tone: "risk",
              current: "FCF -US$1.0억 / Yield -1.0%",
              condition: "FCF 확인",
              reason: "현금흐름 확인",
              nextCheck: "현금흐름표 업데이트 후",
              order: 5
            }
          ],
          dataDate: "2026-06-04"
        }
      },
      MEDIUM: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "MEDIUM",
          companyName: "Medium Priority Inc.",
          sector: "Technology",
          industry: "Software",
          price: 100,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 65,
          riskScore: 45,
          positiveSignalCount: 1,
          riskSignalCount: 1,
          riskSignals: ["성장 둔화"],
          monitoringItems: [
            {
              label: "매출 성장률 YoY",
              category: "성장성",
              priority: "중간",
              tone: "watch",
              current: "5.0%",
              condition: "성장률 확인",
              reason: "성장 둔화 확인",
              nextCheck: "분기 실적 발표 후",
              order: 1
            }
          ],
          dataDate: "2026-06-04"
        }
      }
    });

    const monitoringItems = buildPortfolioMonitoringItems(rows);

    expect(monitoringItems).toHaveLength(2);
    expect(monitoringItems.map((entry) => `${entry.row.holding.ticker}:${entry.item.priority}`)).toEqual([
      "HIGH:높음",
      "MEDIUM:중간"
    ]);
  });

  it("includes ETFs in allocation but excludes them from company diagnosis and monitoring", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "spy",
        ticker: "SPY",
        quantity: 1,
        averageBuyPrice: 90,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "risk",
        ticker: "RISK",
        quantity: 1,
        averageBuyPrice: 80,
        currency: "USD"
      }
    ];

    const rows = buildPortfolioRows(holdings, {
      SPY: {
        status: "loaded",
        data: {
          assetType: "etf",
          isScoringApplicable: false,
          ticker: "SPY",
          companyName: "SPDR S&P 500 ETF Trust",
          sector: "ETF",
          industry: "Large Blend",
          price: 100,
          currency: "USD",
          rating: "중립",
          attractivenessScore: 0,
          riskScore: 0,
          positiveSignalCount: 1,
          riskSignalCount: 0,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      },
      RISK: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "RISK",
          companyName: "Risk Inc.",
          sector: "Consumer",
          industry: "Retail",
          price: 100,
          currency: "USD",
          rating: "고위험",
          attractivenessScore: 35,
          riskScore: 82,
          positiveSignalCount: 0,
          riskSignalCount: 5,
          riskSignals: ["FCF 음수"],
          monitoringItems: [
            {
              label: "FCF와 FCF Yield",
              category: "현금흐름",
              priority: "높음",
              tone: "risk",
              current: "FCF -US$1.0억 / Yield -1.0%",
              condition: "FCF 확인",
              reason: "현금흐름 확인",
              nextCheck: "현금흐름표 업데이트 후",
              order: 5
            }
          ],
          dataDate: "2026-06-04"
        }
      }
    });

    expect(buildHoldingAllocations(rows).map((item) => item.label)).toEqual(["SPY", "RISK"]);
    expect(buildRiskWatchItems(rows).map((item) => item.row.holding.ticker)).toEqual(["RISK"]);
    expect(buildPortfolioMonitoringItems(rows).map((entry) => entry.row.holding.ticker)).toEqual(["RISK"]);
  });

  it("calculates target amounts and trades for portfolio rebalancing", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "nvda",
        ticker: "NVDA",
        quantity: 2,
        averageBuyPrice: 100,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "aapl",
        ticker: "AAPL",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      }
    ];
    const rows = buildPortfolioRows(holdings, {
      NVDA: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "NVDA",
          companyName: "NVIDIA Corporation",
          sector: "Technology",
          industry: "Semiconductors",
          price: 150,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 72,
          riskScore: 62,
          positiveSignalCount: 2,
          riskSignalCount: 3,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      },
      AAPL: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "AAPL",
          companyName: "Apple Inc.",
          sector: "Technology",
          industry: "Consumer Electronics",
          price: 100,
          currency: "USD",
          rating: "중립",
          attractivenessScore: 58,
          riskScore: 45,
          positiveSignalCount: 1,
          riskSignalCount: 1,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      }
    });

    const plan = buildRebalancePlan(
      rows,
      "USD",
      [
        { holdingId: "nvda", targetWeightPercent: 50 },
        { holdingId: "aapl", targetWeightPercent: 50 }
      ],
      100
    );
    const nvda = plan.rows.find((item) => item.row.holding.ticker === "NVDA");
    const aapl = plan.rows.find((item) => item.row.holding.ticker === "AAPL");

    expect(plan.currentTotal).toBe(400);
    expect(plan.targetTotal).toBe(500);
    expect(plan.targetWeightTotal).toBe(100);
    expect(plan.buyAmount).toBe(150);
    expect(plan.sellAmount).toBe(50);
    expect(nvda?.targetAmount).toBe(250);
    expect(nvda?.tradeAmount).toBe(-50);
    expect(nvda?.action).toBe("sell");
    expect(aapl?.targetAmount).toBe(250);
    expect(aapl?.tradeAmount).toBe(150);
    expect(aapl?.action).toBe("buy");
  });

  it("flags concentration and unallocated target weight in rebalancing plans", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "meta",
        ticker: "META",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "spy",
        ticker: "SPY",
        quantity: 1,
        averageBuyPrice: 100,
        currency: "USD"
      }
    ];
    const rows = buildPortfolioRows(holdings, {
      META: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "META",
          companyName: "Meta Platforms, Inc.",
          sector: "Communication Services",
          industry: "Internet Content & Information",
          price: 100,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 68,
          riskScore: 55,
          positiveSignalCount: 2,
          riskSignalCount: 2,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      },
      SPY: {
        status: "loaded",
        data: {
          assetType: "etf",
          isScoringApplicable: false,
          ticker: "SPY",
          companyName: "SPDR S&P 500 ETF Trust",
          sector: "ETF",
          industry: "Large Blend",
          price: 100,
          currency: "USD",
          rating: "중립",
          attractivenessScore: 0,
          riskScore: 0,
          positiveSignalCount: 0,
          riskSignalCount: 0,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      }
    });

    const plan = buildRebalancePlan(
      rows,
      "USD",
      [
        { holdingId: "meta", targetWeightPercent: 45 },
        { holdingId: "spy", targetWeightPercent: 35 }
      ],
      0
    );

    expect(plan.targetWeightTotal).toBe(80);
    expect(plan.unallocatedWeightPercent).toBe(20);
    expect(plan.concentrationLevel).toBe("high");
    expect(plan.concentrationMessage).toContain("40% 이상");
  });

  it("builds a portfolio concentration and correlation risk profile", () => {
    const priceHistory = [
      { date: "2025-12-01", value: 100 },
      { date: "2026-01-01", value: 110 },
      { date: "2026-02-01", value: 121 },
      { date: "2026-03-01", value: 133.1 },
      { date: "2026-04-01", value: 146.41 },
      { date: "2026-05-01", value: 161.051 },
      { date: "2026-06-01", value: 177.1561 }
    ];
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "meta",
        ticker: "META",
        quantity: 47,
        averageBuyPrice: 10,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "googl",
        ticker: "GOOGL",
        quantity: 9,
        averageBuyPrice: 10,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "tsla",
        ticker: "TSLA",
        quantity: 24,
        averageBuyPrice: 10,
        currency: "USD"
      },
      {
        ...baseHolding,
        id: "spy",
        ticker: "SPY",
        quantity: 20,
        averageBuyPrice: 10,
        currency: "USD"
      }
    ];
    const rows = buildPortfolioRows(holdings, {
      META: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "META",
          companyName: "Meta Platforms, Inc.",
          sector: "Communication Services",
          industry: "Internet Content & Information",
          price: 10,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 68,
          riskScore: 55,
          positiveSignalCount: 2,
          riskSignalCount: 2,
          riskSignals: [],
          priceHistory,
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      },
      GOOGL: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "GOOGL",
          companyName: "Alphabet Inc.",
          sector: "Communication Services",
          industry: "Internet Content & Information",
          price: 10,
          currency: "USD",
          rating: "관찰 후보",
          attractivenessScore: 70,
          riskScore: 50,
          positiveSignalCount: 2,
          riskSignalCount: 1,
          riskSignals: [],
          priceHistory: priceHistory.map((point) => ({ ...point, value: point.value / 2 })),
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      },
      TSLA: {
        status: "loaded",
        data: {
          ...equitySnapshotDefaults,
          ticker: "TSLA",
          companyName: "Tesla Inc.",
          sector: "Consumer Discretionary",
          industry: "Auto Manufacturers",
          price: 10,
          currency: "USD",
          rating: "중립",
          attractivenessScore: 55,
          riskScore: 58,
          positiveSignalCount: 1,
          riskSignalCount: 2,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      },
      SPY: {
        status: "loaded",
        data: {
          assetType: "etf",
          isScoringApplicable: false,
          ticker: "SPY",
          companyName: "SPDR S&P 500 ETF Trust",
          sector: "ETF",
          industry: "Large Blend",
          price: 10,
          currency: "USD",
          rating: "중립",
          attractivenessScore: 0,
          riskScore: 0,
          positiveSignalCount: 0,
          riskSignalCount: 0,
          riskSignals: [],
          monitoringItems: [],
          dataDate: "2026-06-04"
        }
      }
    });

    const profile = buildPortfolioRiskProfile(rows, "USD");

    expect(profile.currentTotal).toBe(1000);
    expect(profile.largestPosition?.label).toBe("META");
    expect(profile.largestPosition?.percent).toBeCloseTo(47);
    expect(profile.topThreeWeightPercent).toBeCloseTo(91);
    expect(profile.largestSector?.label).toBe("Communication Services");
    expect(profile.largestSector?.percent).toBeCloseTo(56);
    expect(profile.riskLevel).toBe("high");
    expect(profile.highCorrelationPairs[0]).toMatchObject({
      leftTicker: "META",
      rightTicker: "GOOGL",
      sharedPeriods: 6
    });
    expect(profile.highCorrelationPairs[0].correlation).toBeGreaterThan(0.99);
  });
});
