import { getStockDataProvider } from "@/data/providers";
import type { StockDataProviderMetadata } from "@/data/providers/types";
import { buildFundExcludedScoring, getAssetType, isFundLikeAsset } from "@/lib/assetType";
import { buildPeerValuationBenchmark, calculateStockScore } from "@/lib/scoring";
import type {
  ExploreCategory,
  ExploreStock,
  QuarterlyValue,
  ScoringResult,
  StockData,
  StockSearchResult,
  YearlyValue
} from "@/types/stock";

export interface StockSummary {
  ticker: string;
  companyName: string;
  exchange: string;
  sector: string;
  assetType: StockData["assetType"];
  price: number;
  marketCap: number;
  currency: StockData["currency"];
  rating: ScoringResult["rating"];
  dataDate: string;
  dataType: StockDataProviderMetadata["type"];
  providerId: StockDataProviderMetadata["id"];
  providerName: StockDataProviderMetadata["name"];
}

export interface StockDetailResult {
  stock: StockData;
  scoring: ScoringResult;
  provider: StockDataProviderMetadata;
}

export interface PeerComparisonItem {
  stock: StockData;
  scoring: ScoringResult;
  isCurrent: boolean;
}

export interface PeerComparisonResult {
  label: string;
  basis: string;
  items: PeerComparisonItem[];
}

interface PeerGroup {
  label: string;
  tickers: string[];
}

const peerGroups: PeerGroup[] = [
  {
    label: "AI·반도체 대표 비교군",
    tickers: ["NVDA", "AMD", "AVGO", "TSM", "ASML", "QCOM", "INTC"]
  },
  {
    label: "대형 플랫폼·광고 비교군",
    tickers: ["META", "GOOGL", "AMZN", "MSFT", "SNAP", "PINS", "AAPL"]
  },
  {
    label: "소비자 기술·하드웨어 비교군",
    tickers: ["AAPL", "MSFT", "GOOGL", "AMZN", "META", "005930.KS"]
  },
  {
    label: "전기차·미래 모빌리티 비교군",
    tickers: ["TSLA", "RIVN", "GM", "F", "TM", "HYMTF"]
  },
  {
    label: "국내 반도체·하드웨어 비교군",
    tickers: ["005930.KS", "000660.KS", "006400.KS", "042700.KS"]
  }
];

const normalizePeerTicker = (ticker: string) =>
  ticker
    .trim()
    .toUpperCase()
    .replace(/\.KS$/, "")
    .replace(/\.KQ$/, "");

const findPeerGroup = (stock: StockData): PeerGroup | null => {
  const normalizedTicker = normalizePeerTicker(stock.ticker);
  const directGroup = peerGroups.find((group) =>
    group.tickers.some((ticker) => normalizePeerTicker(ticker) === normalizedTicker)
  );

  if (directGroup) {
    return directGroup;
  }

  const industryText = `${stock.sector} ${stock.industry}`.toLowerCase();

  if (industryText.includes("semiconductor") || industryText.includes("반도체")) {
    return peerGroups[0];
  }
  if (industryText.includes("interactive") || industryText.includes("advertising") || industryText.includes("platform")) {
    return peerGroups[1];
  }
  if (industryText.includes("electronic") || industryText.includes("hardware")) {
    return peerGroups[2];
  }
  if (industryText.includes("auto") || industryText.includes("vehicle") || industryText.includes("mobility")) {
    return peerGroups[3];
  }

  return null;
};

const toPeerItem = (stock: StockData, currentTicker: string, peerStocks: StockData[] = []): PeerComparisonItem => {
  const normalizedStock = ensureQuarterlyHistory(stock);

  return {
    stock: normalizedStock,
    scoring: scoreStock(normalizedStock, peerStocks),
    isCurrent: normalizePeerTicker(normalizedStock.ticker) === normalizePeerTicker(currentTicker)
  };
};

const scoreStock = (stock: StockData, peerStocks: StockData[] = []) => {
  if (isFundLikeAsset(stock)) {
    return buildFundExcludedScoring(stock);
  }

  const peerBenchmark = buildPeerValuationBenchmark(peerStocks.map((peerStock) => peerStock.metrics));

  return calculateStockScore({
    metrics: stock.metrics,
    sector: stock.sector,
    industry: stock.industry,
    businessRisks: stock.businessRisks,
    peerBenchmark
  });
};

const quarterLabels = ["Q1", "Q2", "Q3", "Q4"];
const quarterDates = ["03-31", "06-30", "09-30", "12-31"];
const quarterlyWeights = [0.23, 0.24, 0.25, 0.28];
const perQuarterFactors = [0.97, 0.99, 1.01, 1.03];

const hasQuarterlyData = (stock: StockData) =>
  Boolean(
    stock.historical.quarterly &&
      (stock.historical.quarterly.revenue.length > 0 ||
        stock.historical.quarterly.operatingIncome.length > 0 ||
        stock.historical.quarterly.freeCashFlow.length > 0 ||
        stock.historical.quarterly.per.length > 0)
  );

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

const ensureQuarterlyHistory = (stock: StockData): StockData => {
  if (hasQuarterlyData(stock)) {
    return stock;
  }

  return {
    ...stock,
    historical: {
      ...stock.historical,
      quarterly: {
        revenue: toQuarterlySeries(stock.historical.revenue),
        operatingIncome: toQuarterlySeries(stock.historical.operatingIncome),
        freeCashFlow: toQuarterlySeries(stock.historical.freeCashFlow),
        per: toQuarterlySeries(stock.historical.per, (value, quarterIndex) =>
          Math.round(value * perQuarterFactors[quarterIndex] * 10) / 10
        )
      }
    }
  };
};

export const getStockSummaries = async (watchlistTickers: string[] = []): Promise<{
  stocks: StockSummary[];
  provider: StockDataProviderMetadata;
}> => {
  const provider = getStockDataProvider();
  const stocks = (await provider.listStocks(watchlistTickers)).map(ensureQuarterlyHistory);

  return {
    provider: provider.metadata,
    stocks: stocks.map((stock) => ({
      ticker: stock.ticker,
      companyName: stock.companyName,
      exchange: stock.exchange,
      sector: stock.sector,
      assetType: getAssetType(stock),
      price: stock.price,
      marketCap: stock.marketCap,
      currency: stock.currency,
      rating: scoreStock(stock).rating,
      dataDate: stock.dataDate,
      dataType: provider.metadata.type,
      providerId: provider.metadata.id,
      providerName: provider.metadata.name
    }))
  };
};

export const getStockDetail = async (ticker: string): Promise<StockDetailResult | null> => {
  const provider = getStockDataProvider();
  const stock = await provider.getStockByTicker(ticker);

  if (!stock) {
    return null;
  }

  const normalizedStock = ensureQuarterlyHistory(stock);

  return {
    stock: normalizedStock,
    scoring: scoreStock(normalizedStock),
    provider: provider.metadata
  };
};

export const getPeerComparison = async (stock: StockData): Promise<PeerComparisonResult> => {
  const provider = getStockDataProvider();

  if (isFundLikeAsset(stock)) {
    return {
      label: "ETF 비교 제외",
      basis: "ETF와 펀드는 기업 재무제표 기반 동종업계 비교군에서 제외됩니다.",
      items: [
        {
          stock,
          scoring: buildFundExcludedScoring(stock),
          isCurrent: true
        }
      ]
    };
  }

  const group = findPeerGroup(stock);

  if (group) {
    const fetchedStocks = await Promise.all(
      group.tickers.map(async (ticker) => {
        if (normalizePeerTicker(ticker) === normalizePeerTicker(stock.ticker)) {
          return stock;
        }

        return provider.getStockByTicker(ticker);
      })
    );
    const uniqueStocks = new Map<string, StockData>();

    fetchedStocks
      .filter((item): item is StockData => item !== null)
      .forEach((item) => uniqueStocks.set(normalizePeerTicker(item.ticker), item));

    if (!uniqueStocks.has(normalizePeerTicker(stock.ticker))) {
      uniqueStocks.set(normalizePeerTicker(stock.ticker), stock);
    }
    const normalizedStocks = Array.from(uniqueStocks.values())
      .map(ensureQuarterlyHistory)
      .sort((a, b) => {
        if (normalizePeerTicker(a.ticker) === normalizePeerTicker(stock.ticker)) return -1;
        if (normalizePeerTicker(b.ticker) === normalizePeerTicker(stock.ticker)) return 1;
        return 0;
      });
    const visibleStocks = normalizedStocks.slice(0, 5);

    return {
      label: group.label,
      basis: "비교 기준: 섹터·산업 키워드와 사전 정의된 대표 peer를 함께 사용합니다.",
      items: visibleStocks.map((item) =>
        toPeerItem(
          item,
          stock.ticker,
          normalizedStocks.filter((peer) => normalizePeerTicker(peer.ticker) !== normalizePeerTicker(item.ticker))
        )
      )
    };
  }

  const universe = await provider.listStocks();
  const fallbackPeers = universe.filter(
    (item) =>
      normalizePeerTicker(item.ticker) !== normalizePeerTicker(stock.ticker) &&
      (item.industry === stock.industry || item.sector === stock.sector)
  );

  return {
    label: `${stock.industry} 비교군`,
    basis: "비교 기준: 현재 provider에서 같은 산업 또는 같은 섹터로 확인되는 종목을 사용합니다.",
    items: [stock, ...fallbackPeers.slice(0, 4)].map((item, _index, stocks) =>
      toPeerItem(
        item,
        stock.ticker,
        stocks.filter((peer) => normalizePeerTicker(peer.ticker) !== normalizePeerTicker(item.ticker))
      )
    )
  };
};

export const getCurrentPeerComparisonItem = (comparison: PeerComparisonResult) =>
  comparison.items.find((item) => item.isCurrent) ?? null;

export const getStaticStockParams = async () => {
  const provider = getStockDataProvider();

  if (!provider.metadata.capabilities.staticUniverse) {
    return [];
  }

  const stocks = await provider.listStocks();
  return stocks.map((stock) => ({ ticker: stock.ticker }));
};

export const getExploreStocks = async (category: ExploreCategory): Promise<ExploreStock[]> => {
  const provider = getStockDataProvider();
  return provider.getExploreStocks(category);
};

export const searchStocks = async (query: string): Promise<{
  results: StockSearchResult[];
  provider: StockDataProviderMetadata;
}> => {
  const provider = getStockDataProvider();
  const normalizedQuery = query.trim();

  if (!normalizedQuery) {
    return { results: [], provider: provider.metadata };
  }

  if (provider.searchStocks) {
    return {
      results: await provider.searchStocks(normalizedQuery),
      provider: provider.metadata
    };
  }

  const stocks = await provider.listStocks();
  const upperQuery = normalizedQuery.toUpperCase();

  return {
    provider: provider.metadata,
    results: stocks
      .filter((stock) => `${stock.ticker} ${stock.companyName}`.toUpperCase().includes(upperQuery))
      .slice(0, 8)
      .map((stock) => ({
        ticker: stock.ticker,
        companyName: stock.companyName,
        exchange: stock.exchange,
        sector: stock.sector,
        industry: stock.industry,
        currency: stock.currency,
        source: "provider" as const
      }))
  };
};
