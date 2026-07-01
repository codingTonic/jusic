import { yahooStockDataProvider } from "./yahooProvider";
import { getTossInvestClient, TossInvestApiError } from "./tossInvestClient";
import type { TossInvestPrice, TossInvestStockInfo } from "./tossInvestClient";
import type { ExploreCategory, ExploreStock, StockData, StockSearchResult } from "@/types/stock";
import type { StockDataProvider } from "./types";

interface TossInvestMarketData {
  price?: TossInvestPrice;
  info?: TossInvestStockInfo;
}

const DEFAULT_TICKERS = ["META", "AAPL", "TSLA", "005930.KS"];
const TOSS_BATCH_SIZE = 200;

function normalizeCurrency(value: string | undefined): StockData["currency"] | null {
  if (value === "KRW" || value === "USD") {
    return value;
  }

  return null;
}

function parseDecimal(value: string | number | null | undefined): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toDateOnly(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString().split("T")[0];
}

function appendDataQualityNote(stock: StockData, note: string): StockData {
  return {
    ...stock,
    dataQualityNotes: [...(stock.dataQualityNotes ?? []), note]
  };
}

function toMarketLabel(info: TossInvestStockInfo) {
  return info.market || "KRX/US";
}

function normalizeSecurityType(securityType: string | undefined): StockData["assetType"] | undefined {
  const normalized = (securityType ?? "").toUpperCase();

  if (normalized.includes("ETF")) return "etf";
  if (normalized.includes("FUND")) return "fund";
  if (normalized.includes("STOCK") || normalized.includes("EQUITY")) return "equity";

  return undefined;
}

export function toTossInvestSymbol(ticker: string) {
  const normalized = ticker.trim().toUpperCase();
  const koreanMatch = normalized.match(/^(\d{6})(?:\.(KS|KQ))?$/);

  if (koreanMatch) {
    return koreanMatch[1];
  }

  return normalized.replace(/\.KS$/, "").replace(/\.KQ$/, "");
}

export function mergeTossInvestMarketData(stock: StockData, marketData: TossInvestMarketData): StockData {
  const price = marketData.price;
  const info = marketData.info;
  const lastPrice = parseDecimal(price?.lastPrice);
  const sharesOutstanding = parseDecimal(info?.sharesOutstanding);
  const currency = normalizeCurrency(price?.currency) ?? normalizeCurrency(info?.currency) ?? stock.currency;
  const dataDate = toDateOnly(price?.timestamp) ?? stock.dataDate;
  const assetType = normalizeSecurityType(info?.securityType) ?? stock.assetType;
  const nextPrice = lastPrice ?? stock.price;
  const marketCap =
    sharesOutstanding !== null && sharesOutstanding > 0 && nextPrice > 0 ? Math.round(sharesOutstanding * nextPrice) : stock.marketCap;

  return {
    ...stock,
    companyName: info?.name || info?.englishName || stock.companyName,
    exchange: info ? toMarketLabel(info) : stock.exchange,
    assetType,
    currency,
    price: nextPrice,
    marketCap,
    dataDate,
    dataQualityNotes: [
      ...(stock.dataQualityNotes ?? []),
      price
        ? "토스증권 Open API 현재가를 반영했습니다. 재무제표와 밸류에이션 지표는 Yahoo Finance 데이터를 유지합니다."
        : "토스증권 Open API에서 현재가를 찾지 못해 Yahoo Finance 현재가를 유지했습니다."
    ]
  };
}

function indexBySymbol<T extends { symbol: string }>(items: T[]) {
  return new Map(items.map((item) => [toTossInvestSymbol(item.symbol), item]));
}

function chunk<T>(items: T[], size: number) {
  const result: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }

  return result;
}

async function enrichStocksWithTossInvest(stocks: StockData[]): Promise<StockData[]> {
  if (stocks.length === 0) {
    return [];
  }

  const client = getTossInvestClient();

  if (!client.isConfigured) {
    return stocks.map((stock) =>
      appendDataQualityNote(
        stock,
        "토스증권 Open API 키가 없어 Yahoo Finance 데이터를 사용했습니다. TOSS_INVEST_CLIENT_ID와 TOSS_INVEST_CLIENT_SECRET을 설정하면 현재가를 토스증권으로 보강합니다."
      )
    );
  }

  const symbols = Array.from(new Set(stocks.map((stock) => toTossInvestSymbol(stock.ticker)).filter(Boolean)));

  try {
    const [prices, stockInfos] = await Promise.all([
      Promise.all(chunk(symbols, TOSS_BATCH_SIZE).map((batch) => client.getPrices(batch))),
      Promise.all(chunk(symbols, TOSS_BATCH_SIZE).map((batch) => client.getStocks(batch)))
    ]);
    const priceBySymbol = indexBySymbol(prices.flat());
    const stockInfoBySymbol = indexBySymbol(stockInfos.flat());

    return stocks.map((stock) => {
      const symbol = toTossInvestSymbol(stock.ticker);

      return mergeTossInvestMarketData(stock, {
        price: priceBySymbol.get(symbol),
        info: stockInfoBySymbol.get(symbol)
      });
    });
  } catch (error) {
    const reason =
      error instanceof TossInvestApiError && error.code
        ? `${error.code}: ${error.message}`
        : error instanceof Error
          ? error.message
          : "알 수 없는 오류";

    console.warn("Toss Invest enrichment failed:", error);

    return stocks.map((stock) =>
      appendDataQualityNote(stock, `토스증권 Open API 연동 중 오류가 발생해 Yahoo Finance 데이터를 유지했습니다. (${reason})`)
    );
  }
}

export const tossInvestStockDataProvider: StockDataProvider = {
  metadata: {
    id: "tossinvest",
    name: "Yahoo + Toss Invest Hybrid Provider",
    type: "hybrid",
    description: "Yahoo Finance 재무 데이터에 토스증권 Open API의 국내/미국 종목 현재가와 종목 기본정보를 결합합니다.",
    attribution: "Yahoo Finance API + Toss Invest Open API",
    capabilities: {
      listStocks: true,
      getStockByTicker: true,
      staticUniverse: false,
      realTimePrice: true,
      financialStatements: true,
      valuationMetrics: true
    }
  },

  async listStocks(tickers?: string[]): Promise<StockData[]> {
    const stocks = await yahooStockDataProvider.listStocks(tickers ?? DEFAULT_TICKERS);
    return enrichStocksWithTossInvest(stocks);
  },

  async getStockByTicker(ticker: string): Promise<StockData | null> {
    const stock = await yahooStockDataProvider.getStockByTicker(ticker);

    if (!stock) {
      return null;
    }

    const [enrichedStock] = await enrichStocksWithTossInvest([stock]);
    return enrichedStock;
  },

  async getExploreStocks(category: ExploreCategory): Promise<ExploreStock[]> {
    return yahooStockDataProvider.getExploreStocks(category);
  },

  async searchStocks(query: string): Promise<StockSearchResult[]> {
    return yahooStockDataProvider.searchStocks ? yahooStockDataProvider.searchStocks(query) : [];
  }
};
