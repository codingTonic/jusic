import type { ExploreCategory, ExploreStock, StockData, StockSearchResult } from "@/types/stock";

export type StockDataProviderId = "mock" | "sec-edgar" | "opendart" | "krx" | "yahoo" | "tossinvest";

export type StockDataProviderType = "mock" | "external" | "hybrid";

export interface StockDataProviderCapabilities {
  listStocks: boolean;
  getStockByTicker: boolean;
  staticUniverse: boolean;
  realTimePrice: boolean;
  financialStatements: boolean;
  valuationMetrics: boolean;
}

export interface StockDataProviderMetadata {
  id: StockDataProviderId;
  name: string;
  type: StockDataProviderType;
  description: string;
  attribution: string;
  capabilities: StockDataProviderCapabilities;
}

export interface StockDataProvider {
  metadata: StockDataProviderMetadata;
  listStocks(tickers?: string[]): Promise<StockData[]>;
  getStockByTicker(ticker: string): Promise<StockData | null>;
  getExploreStocks(category: ExploreCategory): Promise<ExploreStock[]>;
  searchStocks?(query: string): Promise<StockSearchResult[]>;
}

export interface PlannedStockDataProvider {
  metadata: StockDataProviderMetadata;
  integrationNotes: string[];
}
