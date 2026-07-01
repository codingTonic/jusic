import type { CurrencyCode } from "@/types/stock";

export interface PortfolioHolding {
  id: string;
  ticker: string;
  quantity: number;
  averageBuyPrice: number;
  currency: CurrencyCode;
  averageFxRate?: number | null;
  memo: string;
  createdAt: string;
  updatedAt: string;
}
