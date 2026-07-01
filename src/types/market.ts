export interface Sp500UniverseItem {
  symbol: string;
  yahooSymbol: string;
  name: string;
  sector: string;
  industry: string;
}

export interface Sp500HeatmapStock {
  symbol: string;
  yahooSymbol: string;
  name: string;
  sector: string;
  industry: string;
  price: number;
  change: number;
  changePercent: number;
  marketCap: number;
  volume: number | null;
  marketState: string | null;
  dataTime: string | null;
}

export interface Sp500HeatmapSector {
  sector: string;
  marketCap: number;
  changePercent: number;
  count: number;
  advancingCount: number;
  decliningCount: number;
  stocks: Sp500HeatmapStock[];
}

export interface Sp500HeatmapResponse {
  generatedAt: string;
  source: string;
  isFallbackUniverse: boolean;
  universeCount: number;
  quoteCount: number;
  excludedCount: number;
  failedSymbols: string[];
  cache: {
    universeTtlSeconds: number;
    quoteTtlSeconds: number;
    universeExpiresAt: string;
    quotesExpiresAt: string;
  };
  sectors: Sp500HeatmapSector[];
}

export type TrendingStockRegion = "US" | "KR";

export type TrendingStockDirection = "up" | "down" | "flat";

export interface TrendingStock {
  ticker: string;
  displayTicker: string;
  companyName: string;
  region: TrendingStockRegion;
  market: string;
  currency: "USD" | "KRW";
  price: number;
  changePercent: number;
  direction: TrendingStockDirection;
  volume: number | null;
  averageVolume: number | null;
  volumeRatio: number | null;
  marketCap: number | null;
  attentionScore: number;
  tags: string[];
  reason: string;
  riskNote: string;
  dataTime: string | null;
}

export interface TrendingStocksResponse {
  generatedAt: string;
  dateKey: string;
  source: string;
  isFallback: boolean;
  universeCount: number;
  quoteCount: number;
  failedSymbols: string[];
  cache: {
    ttlSeconds: number;
    expiresAt: string;
  };
  stocks: TrendingStock[];
}

export type EconomicEventCategory = "inflation" | "labor" | "growth" | "consumer" | "policy";

export type EconomicEventImportance = "high" | "medium";

export type EconomicImpactDirection = "higher-good" | "lower-good" | "balanced" | "policy-dovish-good";

export type EconomicEventValueStatus = "scheduled" | "released" | "pending-update";

export interface EconomicEventValueSnapshot {
  metricLabel: string;
  unitLabel: string;
  status: EconomicEventValueStatus;
  result: string | null;
  forecast: string | null;
  previous: string | null;
  source: string;
  updatedAt: string | null;
}

export interface EconomicCalendarEvent {
  id: string;
  name: string;
  shortName: string;
  category: EconomicEventCategory;
  importance: EconomicEventImportance;
  releaseAt: string;
  releaseTimeEt: string;
  referencePeriod: string;
  source: string;
  sourceUrl: string;
  impactDirection: EconomicImpactDirection;
  oneLineMeaning: string;
  ifHigher: string;
  ifLower: string;
  beginnerRule: string;
  marketFocus: string[];
  valueSnapshot: EconomicEventValueSnapshot;
}

export interface EconomicCalendarResponse {
  generatedAt: string;
  source: string;
  sourceUrls: string[];
  events: EconomicCalendarEvent[];
}
