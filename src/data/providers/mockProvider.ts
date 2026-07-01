import { mockStocks } from "@/data/mockStocks";
import type { ExploreCategory, ExploreStock, QuarterlyValue, StockData, StockSearchResult, YearlyValue } from "@/types/stock";
import type { StockDataProvider } from "./types";
import { getKoreanCompanyName } from "@/lib/koreanNames";

const normalizeTicker = (ticker: string) => ticker.trim().toUpperCase();
const quarterLabels = ["Q1", "Q2", "Q3", "Q4"];
const quarterDates = ["03-31", "06-30", "09-30", "12-31"];
const quarterlyWeights = [0.23, 0.24, 0.25, 0.28];
const perQuarterFactors = [0.97, 0.99, 1.01, 1.03];

const toQuarterlySeries = (
  annualSeries: YearlyValue[],
  transformValue: (value: number, quarterIndex: number) => number | null = (value, quarterIndex) =>
    Math.round(value * quarterlyWeights[quarterIndex])
): QuarterlyValue[] =>
  annualSeries
    .flatMap((item) =>
      quarterLabels.map((quarter, quarterIndex) => ({
        period: `${item.year} ${quarter}`,
        date: `${item.year}-${quarterDates[quarterIndex]}`,
        value: item.value === null ? null : transformValue(item.value, quarterIndex)
      }))
    )
    .slice(-20);

const withNormalizedDisplayData = (stock: StockData): StockData => ({
  ...stock,
  companyName: getKoreanCompanyName(stock.ticker, stock.companyName),
  historical: {
    ...stock.historical,
    quarterly: stock.historical.quarterly ?? {
      revenue: toQuarterlySeries(stock.historical.revenue),
      operatingIncome: toQuarterlySeries(stock.historical.operatingIncome),
      freeCashFlow: toQuarterlySeries(stock.historical.freeCashFlow),
      per: toQuarterlySeries(stock.historical.per, (value, quarterIndex) =>
        Math.round(value * perQuarterFactors[quarterIndex] * 10) / 10
      )
    }
  }
});

export const mockStockDataProvider: StockDataProvider = {
  metadata: {
    id: "mock",
    name: "Mock Stock Provider",
    type: "mock",
    description: "MVP 개발과 데모를 위한 정적 예시 데이터 provider입니다.",
    attribution: "내장 mock 데이터",
    capabilities: {
      listStocks: true,
      getStockByTicker: true,
      staticUniverse: true,
      realTimePrice: false,
      financialStatements: true,
      valuationMetrics: true
    }
  },
  async listStocks(tickers?: string[]): Promise<StockData[]> {
    if (tickers === undefined) {
      return mockStocks.map(withNormalizedDisplayData);
    }
    if (tickers.length === 0) {
      return [];
    }
    const normalized = tickers.map((t) => t.trim().toUpperCase());
    const list = mockStocks.filter((stock) => {
      const stockTicker = stock.ticker.toUpperCase();
      return (
        normalized.includes(stockTicker) ||
        (stockTicker === "005930" && normalized.includes("005930.KS")) ||
        (stockTicker === "005930.KS" && normalized.includes("005930"))
      );
    });
    return list.map(withNormalizedDisplayData);
  },
  async getStockByTicker(ticker: string): Promise<StockData | null> {
    const normalizedTicker = normalizeTicker(ticker);
    const stock = mockStocks.find((stock) => {
      const mockNorm = normalizeTicker(stock.ticker);
      return (
        mockNorm === normalizedTicker ||
        (mockNorm === "005930" && normalizedTicker === "005930.KS") ||
        (mockNorm === "005930.KS" && normalizedTicker === "005930")
      );
    }) ?? null;
    if (!stock) return null;
    return withNormalizedDisplayData(stock);
  },
  async searchStocks(query: string): Promise<StockSearchResult[]> {
    const normalizedQuery = query.trim().toUpperCase();

    if (!normalizedQuery) {
      return [];
    }

    return mockStocks
      .filter((stock) => {
        const ticker = stock.ticker.toUpperCase();
        const companyName = stock.companyName.toUpperCase();
        const displayName = getKoreanCompanyName(stock.ticker, stock.companyName).toUpperCase();
        const queryWithoutSuffix = normalizedQuery.replace(/\.(KS|KQ)$/, "");

        return (
          ticker.includes(normalizedQuery) ||
          ticker.replace(/\.(KS|KQ)$/, "").includes(queryWithoutSuffix) ||
          companyName.includes(normalizedQuery) ||
          displayName.includes(normalizedQuery)
        );
      })
      .map(withNormalizedDisplayData)
      .slice(0, 8)
      .map((stock) => ({
        ticker: stock.ticker,
        companyName: stock.companyName,
        exchange: stock.exchange,
        sector: stock.sector,
        industry: stock.industry,
        currency: stock.currency,
        source: "provider" as const
      }));
  },
  async getExploreStocks(category: ExploreCategory): Promise<ExploreStock[]> {
    let rawList: ExploreStock[] = [];

    if (category === "us-large-cap") {
      rawList = [
        { ticker: "GOOGL", companyName: "Alphabet Inc. Cl A", price: 175.43, changePercent: 1.12, currency: "USD" },
        { ticker: "NVDA", companyName: "NVIDIA Corp.", price: 1205.12, changePercent: 4.82, currency: "USD" },
        { ticker: "AAPL", companyName: "Apple Inc.", price: 204.15, changePercent: -0.45, currency: "USD" },
        { ticker: "MSFT", companyName: "Microsoft Corp.", price: 415.60, changePercent: 0.85, currency: "USD" },
        { ticker: "AMZN", companyName: "Amazon.com, Inc.", price: 185.20, changePercent: -1.15, currency: "USD" }
      ];
    } else if (category === "kr-large-cap") {
      rawList = [
        { ticker: "005930.KS", companyName: "삼성전자", price: 78000, changePercent: 0.64, currency: "KRW" },
        { ticker: "000660.KS", companyName: "SK하이닉스", price: 193200, changePercent: 2.45, currency: "KRW" },
        { ticker: "035420.KS", companyName: "NAVER", price: 185300, changePercent: -1.22, currency: "KRW" },
        { ticker: "035720.KS", companyName: "카카오", price: 48300, changePercent: 0.42, currency: "KRW" },
        { ticker: "005380.KS", companyName: "현대자동차", price: 254000, changePercent: 1.80, currency: "KRW" }
      ];
    } else {
      rawList = [
        { ticker: "NVDA", companyName: "NVIDIA Corp.", price: 1205.12, changePercent: 4.82, currency: "USD" },
        { ticker: "AVGO", companyName: "Broadcom Inc.", price: 176.41, changePercent: 2.18, currency: "USD" },
        { ticker: "AMD", companyName: "Advanced Micro Devices, Inc.", price: 164.08, changePercent: 1.72, currency: "USD" },
        { ticker: "TSLA", companyName: "Tesla, Inc.", price: 183.72, changePercent: 3.42, currency: "USD" },
        { ticker: "META", companyName: "Meta Platforms, Inc.", price: 636.25, changePercent: 1.25, currency: "USD" }
      ];
    }

    return rawList.map((item) => ({
      ...item,
      companyName: getKoreanCompanyName(item.ticker, item.companyName)
    })).sort((a, b) => b.changePercent - a.changePercent);
  }
};
