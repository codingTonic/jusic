import { mockStockDataProvider } from "./mockProvider";
import { yahooStockDataProvider } from "./yahooProvider";
import { openDartStockDataProvider } from "./openDartProvider";
import { tossInvestStockDataProvider } from "./tossInvestProvider";
import { plannedStockDataProviders } from "./plannedProviders";
import type { PlannedStockDataProvider, StockDataProvider, StockDataProviderId } from "./types";

const providerRegistry: Record<string, StockDataProvider> = {
  [mockStockDataProvider.metadata.id]: mockStockDataProvider,
  [yahooStockDataProvider.metadata.id]: yahooStockDataProvider,
  [openDartStockDataProvider.metadata.id]: openDartStockDataProvider,
  [tossInvestStockDataProvider.metadata.id]: tossInvestStockDataProvider
};

const normalizeProviderId = (providerId: string) => providerId.trim().toLowerCase();

export const getStockDataProvider = (providerId = process.env.STOCK_DATA_PROVIDER ?? "mock"): StockDataProvider => {
  const normalizedProviderId = normalizeProviderId(providerId);
  const provider = providerRegistry[normalizedProviderId];

  if (!provider) {
    const plannedProvider = plannedStockDataProviders.find((item) => item.metadata.id === normalizedProviderId);
    const plannedMessage = plannedProvider
      ? `${plannedProvider.metadata.name}는 아직 구현 예정 provider입니다.`
      : "등록되지 않은 provider입니다.";

    throw new Error(`Stock data provider '${providerId}'를 사용할 수 없습니다. ${plannedMessage}`);
  }

  return provider;
};

export const listActiveStockDataProviders = () => Object.values(providerRegistry).map((provider) => provider.metadata);

export const listPlannedStockDataProviders = (): PlannedStockDataProvider[] => plannedStockDataProviders;

export const isStockDataProviderId = (value: string): value is StockDataProviderId =>
  value === "mock" ||
  value === "sec-edgar" ||
  value === "opendart" ||
  value === "krx" ||
  value === "yahoo" ||
  value === "tossinvest";
