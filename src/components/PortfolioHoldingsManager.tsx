"use client";

import Link from "next/link";
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { currency as formatCurrency } from "@/lib/format";
import { getAssetTypeLabel, normalizeAssetType } from "@/lib/assetType";
import { buildMonitoringChecklist, monitoringPriorityRank } from "@/lib/monitoringChecklist";
import { exportPortfolioHoldingsToCsv, parsePortfolioHoldingsCsv } from "@/lib/portfolioCsv";
import { RatingBadge } from "@/components/RatingBadge";
import type {
  AssetType,
  CurrencyCode,
  EtfHolding,
  HistoricalPricePoint,
  Rating,
  ScoringResult,
  StockData,
  StockSearchResult
} from "@/types/stock";
import type { MonitoringItem, MonitoringPriority } from "@/lib/monitoringChecklist";
import type { PortfolioHolding } from "@/types/portfolio";

const STORAGE_KEY = "portfolio_holdings_v1";
const WORKSPACE_STORAGE_KEY = "portfolio_workspace_v1";

export interface PortfolioProfile {
  id: string;
  name: string;
  holdings: PortfolioHolding[];
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioWorkspace {
  activePortfolioId: string;
  portfolios: PortfolioProfile[];
}

interface HoldingFormState {
  ticker: string;
  quantity: string;
  averageBuyPrice: string;
  currency: CurrencyCode;
  averageFxRate: string;
  memo: string;
}

type CsvNotice =
  | {
      tone: "success" | "warning" | "error";
      message: string;
      details?: string[];
    }
  | null;

interface TossInvestImportHolding {
  ticker: string;
  name?: string;
  currency: CurrencyCode;
  quantity: number;
  averageBuyPrice: number;
}

interface PortfolioHoldingMergeResult {
  holdings: PortfolioHolding[];
  addedCount: number;
  updatedCount: number;
}

interface StockSnapshot {
  ticker: string;
  companyName: string;
  sector: string;
  industry: string;
  assetType: AssetType;
  isScoringApplicable: boolean;
  price: number;
  currency: CurrencyCode;
  rating: Rating;
  attractivenessScore: number;
  riskScore: number;
  positiveSignalCount: number;
  riskSignalCount: number;
  riskSignals: string[];
  etfTopHoldings?: EtfHolding[];
  priceHistory?: HistoricalPricePoint[];
  monitoringItems: MonitoringItem[];
  dataDate: string;
}

type SnapshotEntry =
  | {
      status: "loaded";
      data: StockSnapshot;
    }
  | {
      status: "error";
      message: string;
    };

type SnapshotMap = Record<string, SnapshotEntry>;

interface PortfolioRow {
  holding: PortfolioHolding;
  snapshot?: StockSnapshot;
  snapshotStatus: "loaded" | "loading" | "error";
  snapshotMessage?: string;
  investedValue: number;
  currentValue: number | null;
  currentCurrency: CurrencyCode;
  isComparable: boolean;
  gainLoss: number | null;
  gainLossPercent: number | null;
  weightPercent: number | null;
}

interface CurrencySummary {
  currency: CurrencyCode;
  positionCount: number;
  pricedCount: number;
  investedValue: number;
  comparableInvestedValue: number;
  currentValue: number;
  gainLoss: number | null;
  gainLossPercent: number | null;
  issueCount: number;
}

interface FxConvertedRow {
  row: PortfolioRow;
  currentValueKrw: number;
  investedValueKrw: number | null;
  stockGainKrw: number | null;
  fxGainKrw: number | null;
  totalGainKrw: number | null;
  totalGainPercent: number | null;
  averageFxRate: number | null;
}

export interface FxSummary {
  usdKrwRate: number;
  totalCurrentValueKrw: number;
  krwCurrentValue: number;
  usdCurrentValueKrw: number;
  investedValueKrw: number;
  stockGainKrw: number;
  fxGainKrw: number;
  totalGainKrw: number;
  totalGainPercent: number | null;
  gainEligibleCount: number;
  missingAverageFxCount: number;
  rows: FxConvertedRow[];
}

interface AllocationItem {
  key: string;
  label: string;
  detail: string;
  currency: CurrencyCode;
  value: number;
  percent: number;
}

export interface PortfolioHeatmapTile {
  key: string;
  ticker: string;
  companyName: string;
  sector: string;
  currency: CurrencyCode;
  value: number;
  weightPercent: number;
  gainLossPercent: number | null;
  isComparable: boolean;
  isFundLike: boolean;
}

export interface PortfolioHeatmapGroup {
  key: string;
  sector: string;
  currency: CurrencyCode;
  value: number;
  percent: number;
  tiles: PortfolioHeatmapTile[];
}

export type PortfolioAlertSeverity = "high" | "warning" | "info";

export interface PortfolioAlertSettings {
  maxPositionWeightPercent: number;
  lossAlertPercent: number;
  riskScoreThreshold: number;
  riskSignalCountThreshold: number;
}

export interface PortfolioAlert {
  id: string;
  ticker: string;
  title: string;
  description: string;
  severity: PortfolioAlertSeverity;
  metric: string;
  action: string;
}

interface RiskWatchItem {
  row: PortfolioRow;
  priorityScore: number;
}

interface PortfolioMonitoringItem {
  row: PortfolioRow;
  item: MonitoringItem;
  priorityScore: number;
}

export interface CorrelationPair {
  leftTicker: string;
  rightTicker: string;
  correlation: number;
  combinedWeightPercent: number;
  sharedPeriods: number;
}

export interface PortfolioRiskProfile {
  currency: CurrencyCode;
  rows: PortfolioRow[];
  currentTotal: number;
  riskScore: number;
  riskLevel: ConcentrationLevel;
  largestPosition: AllocationItem | null;
  topThreeWeightPercent: number | null;
  largestSector: AllocationItem | null;
  averageCorrelation: number | null;
  correlationPairCount: number;
  highCorrelationPairs: CorrelationPair[];
  priceHistoryCoverage: {
    availableRows: number;
    totalRows: number;
  };
  signals: {
    title: string;
    description: string;
    level: ConcentrationLevel;
  }[];
}

export interface RebalanceTarget {
  holdingId: string;
  targetWeightPercent: number;
}

export type RebalanceAction = "buy" | "sell" | "hold";

export type ConcentrationLevel = "none" | "watch" | "warning" | "high";

export interface RebalancePlanRow {
  row: PortfolioRow;
  currentAmount: number;
  currentWeightPercent: number;
  targetWeightPercent: number;
  targetAmount: number;
  tradeAmount: number;
  estimatedWeightPercent: number;
  action: RebalanceAction;
}

export interface RebalancePlan {
  currency: CurrencyCode;
  currentTotal: number;
  cashAmount: number;
  targetTotal: number;
  targetWeightTotal: number;
  unallocatedWeightPercent: number;
  overAllocatedWeightPercent: number;
  buyAmount: number;
  sellAmount: number;
  netTradeAmount: number;
  maxTargetWeightPercent: number;
  concentrationLevel: ConcentrationLevel;
  concentrationMessage: string | null;
  rows: RebalancePlanRow[];
}

const emptyForm: HoldingFormState = {
  ticker: "",
  quantity: "",
  averageBuyPrice: "",
  currency: "USD",
  averageFxRate: "",
  memo: ""
};

const currencyCodes: CurrencyCode[] = ["USD", "KRW"];

const defaultAlertSettings: PortfolioAlertSettings = {
  maxPositionWeightPercent: 30,
  lossAlertPercent: 10,
  riskScoreThreshold: 70,
  riskSignalCountThreshold: 3
};

const isCurrencyCode = (value: unknown): value is CurrencyCode => value === "USD" || value === "KRW";

const ratingSet = new Set<Rating>(["우량 후보", "관찰 후보", "고위험", "매력 낮음", "중립"]);

const isRating = (value: unknown): value is Rating => typeof value === "string" && ratingSet.has(value as Rating);

const normalizeTicker = (value: string) => value.trim().toUpperCase();

function normalizeEtfTopHoldings(value: unknown): EtfHolding[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item): EtfHolding | null => {
      if (!item || typeof item !== "object") return null;
      const holding = item as Partial<EtfHolding>;
      if (typeof holding.symbol !== "string" || typeof holding.name !== "string") return null;
      if (!Number.isFinite(Number(holding.weightPercent))) return null;

      return {
        symbol: holding.symbol,
        name: holding.name,
        weightPercent: Number(holding.weightPercent)
      };
    })
    .filter((item): item is EtfHolding => item !== null)
    .slice(0, 10);
}

function normalizePriceHistory(value: unknown): HistoricalPricePoint[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item): HistoricalPricePoint | null => {
      if (!item || typeof item !== "object") return null;
      const point = item as Partial<HistoricalPricePoint>;
      const price = Number(point.value);

      if (typeof point.date !== "string" || !Number.isFinite(price) || price <= 0) {
        return null;
      }

      return {
        date: point.date,
        value: price
      };
    })
    .filter((item): item is HistoricalPricePoint => item !== null)
    .sort((left, right) => left.date.localeCompare(right.date));
}

const numberFormatter = new Intl.NumberFormat("ko-KR", {
  maximumFractionDigits: 4
});

const formatPercentValue = (value: number | null, digits = 1) => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";
  return `${value.toFixed(digits)}%`;
};

const formatSignedCurrency = (value: number | null, currency: CurrencyCode) => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";
  const formatted = formatCurrency(Math.abs(value), currency);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return formatted;
};

const formatFxRate = (value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";
  return new Intl.NumberFormat("ko-KR", {
    maximumFractionDigits: 2
  }).format(value);
};

const formatWeightInput = (value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "";
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

const gainTextClass = (value: number | null) => {
  if (value === null || value === 0) return "text-slate-700";
  return value > 0 ? "text-teal-700" : "text-red-700";
};

const heatmapToneClass = (gainLossPercent: number | null) => {
  if (gainLossPercent === null || !Number.isFinite(gainLossPercent)) {
    return {
      tile: "border-slate-600 bg-slate-700 text-white",
      muted: "text-slate-200",
      badge: "border-white/20 bg-white/10 text-slate-100"
    };
  }
  if (gainLossPercent >= 20) {
    return {
      tile: "border-emerald-300 bg-emerald-600 text-white",
      muted: "text-emerald-50",
      badge: "border-white/30 bg-white/15 text-white"
    };
  }
  if (gainLossPercent >= 5) {
    return {
      tile: "border-teal-300 bg-teal-600 text-white",
      muted: "text-teal-50",
      badge: "border-white/30 bg-white/15 text-white"
    };
  }
  if (gainLossPercent >= 0) {
    return {
      tile: "border-teal-200 bg-teal-100 text-teal-950",
      muted: "text-teal-800",
      badge: "border-teal-200 bg-white/70 text-teal-800"
    };
  }
  if (gainLossPercent <= -20) {
    return {
      tile: "border-red-300 bg-red-700 text-white",
      muted: "text-red-50",
      badge: "border-white/30 bg-white/15 text-white"
    };
  }
  if (gainLossPercent <= -5) {
    return {
      tile: "border-rose-300 bg-rose-600 text-white",
      muted: "text-rose-50",
      badge: "border-white/30 bg-white/15 text-white"
    };
  }

  return {
    tile: "border-red-200 bg-red-100 text-red-950",
    muted: "text-red-800",
    badge: "border-red-200 bg-white/70 text-red-800"
  };
};

const alertSeverityClass: Record<PortfolioAlertSeverity, string> = {
  high: "border-red-200 bg-red-50 text-red-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-blue-200 bg-blue-50 text-blue-900"
};

const alertSeverityLabel: Record<PortfolioAlertSeverity, string> = {
  high: "높음",
  warning: "주의",
  info: "확인"
};

const riskToneClass = (row: PortfolioRow) => {
  if (!row.snapshot || !row.snapshot.isScoringApplicable) return "border-slate-200 bg-white";
  if (row.snapshot.rating === "고위험" || row.snapshot.riskScore >= 75 || row.snapshot.riskSignalCount >= 5) {
    return "border-red-200 bg-red-50/35";
  }
  if (row.snapshot.rating === "매력 낮음" || row.snapshot.riskScore >= 60 || row.snapshot.riskSignalCount >= 3) {
    return "border-amber-200 bg-amber-50/35";
  }
  return "border-slate-200 bg-white";
};

const riskToneLabel = (row: PortfolioRow) => {
  if (!row.snapshot || !row.snapshot.isScoringApplicable) return null;
  if (row.snapshot.rating === "고위험" || row.snapshot.riskScore >= 75 || row.snapshot.riskSignalCount >= 5) {
    return "위험 집중 확인";
  }
  if (row.snapshot.rating === "매력 낮음" || row.snapshot.riskScore >= 60 || row.snapshot.riskSignalCount >= 3) {
    return "주의 관찰";
  }
  return null;
};

function EtfHoldingsPreview({
  holdings,
  heldTickerSet,
  portfolioWeightPercent
}: {
  holdings: EtfHolding[];
  heldTickerSet: Set<string>;
  portfolioWeightPercent: number | null;
}) {
  const topHoldings = holdings.slice(0, 10);
  const overlapCount = topHoldings.filter((holding) => heldTickerSet.has(normalizeTicker(holding.symbol))).length;

  return (
    <div className="mt-3 rounded-md border border-violet-100 bg-violet-50/45 px-3 py-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold text-violet-900">ETF 상위 구성 종목</p>
          <p className="mt-1 text-xs font-semibold leading-5 text-violet-800">
            ETF 안에 들어있는 종목과 비중입니다. 직접 보유 중인 종목은 강조 표시합니다.
          </p>
        </div>
        <span className="w-fit rounded-md border border-violet-200 bg-white px-2 py-0.5 text-[11px] font-bold text-violet-800">
          {topHoldings.length > 0 ? `${topHoldings.length}개` : "데이터 없음"}
        </span>
      </div>

      {topHoldings.length > 0 ? (
        <>
          {overlapCount > 0 ? (
            <p className="mt-3 rounded-md border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">
              직접 보유 종목과 겹치는 구성 종목 {overlapCount}개가 있습니다.
            </p>
          ) : null}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {topHoldings.map((item) => {
              const isDirectHolding = heldTickerSet.has(normalizeTicker(item.symbol));
              const etfWeightPercent = item.weightPercent * 100;
              const portfolioExposurePercent =
                portfolioWeightPercent !== null && Number.isFinite(portfolioWeightPercent)
                  ? portfolioWeightPercent * item.weightPercent
                  : null;

              return (
                <div
                  key={`${item.symbol}-${item.name}`}
                  className={`rounded-md border px-3 py-2 ${
                    isDirectHolding ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-black text-ink">{item.symbol}</p>
                        {isDirectHolding ? (
                          <span className="rounded border border-amber-200 bg-white px-1.5 py-0.5 text-[11px] font-bold text-amber-800">
                            직접 보유
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-500">{item.name}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-black tabular-nums text-slate-900">{formatPercentValue(etfWeightPercent, 2)}</p>
                      <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-slate-500">
                        포트 {formatPercentValue(portfolioExposurePercent, 2)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.min(100, Math.max(0, etfWeightPercent))}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p className="mt-3 rounded-md border border-dashed border-violet-200 bg-white/80 px-3 py-3 text-xs font-semibold leading-5 text-slate-600">
          이 ETF의 구성 종목 데이터가 provider에서 제공되지 않았습니다. ETF 상세 화면이나 운용사 자료에서 최신 구성 종목을 확인하세요.
        </p>
      )}
    </div>
  );
}

function HoldingTickerSearchInput({
  value,
  onChange,
  onSelect
}: {
  value: string;
  onChange: (value: string) => void;
  onSelect: (result: StockSearchResult) => void;
}) {
  const [results, setResults] = useState<StockSearchResult[]>([]);
  const [searchedQuery, setSearchedQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const closeResults = () => {
    setHasSearched(false);
  };

  const searchByQuery = async (query: string) => {
    const cleanQuery = query.trim();
    if (!cleanQuery) return;

    setIsSearching(true);
    setHasSearched(true);
    setSearchedQuery(cleanQuery);

    try {
      const response = await fetch(`/api/stocks/search?q=${encodeURIComponent(cleanQuery)}`);
      if (!response.ok) {
        throw new Error("종목 검색에 실패했습니다.");
      }

      const data = await response.json();
      setResults(Array.isArray(data.results) ? data.results : []);
    } catch (searchError) {
      console.error("Portfolio stock search failed:", searchError);
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="relative grid gap-2">
      <span className="text-sm font-bold text-slate-700">종목 검색</span>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void searchByQuery(value);
            }
            if (event.key === "Escape") {
              closeResults();
            }
          }}
          placeholder="예: 삼성, LG전자, NVDA, 005930"
          className="h-11 min-w-0 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
        />
        <button
          type="button"
          onClick={() => searchByQuery(value)}
          disabled={isSearching}
          className="h-11 rounded-md bg-slate-950 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {isSearching ? "검색 중" : "검색"}
        </button>
      </div>
      <p className="text-xs font-semibold leading-5 text-slate-500">
        회사명이나 티커로 검색한 뒤 결과를 선택하면 보유 종목 티커에 반영됩니다.
      </p>

      {hasSearched ? (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 rounded-lg border border-slate-200 bg-slate-50/95 p-3 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-normal text-slate-500">검색 결과</p>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                {isSearching ? "검색 중" : `${results.length}개 후보`}
              </p>
            </div>
            <button
              type="button"
              onClick={closeResults}
              aria-label="검색 결과 닫기"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-lg font-bold leading-none text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-ink focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              ×
            </button>
          </div>

          {results.length > 0 ? (
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
              {results.map((result) => (
                <button
                  key={`${result.ticker}-${result.exchange ?? ""}`}
                  type="button"
                  onClick={() => {
                    onSelect(result);
                    setHasSearched(false);
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-3 text-left transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-ink">{result.ticker}</span>
                        {result.exchange ? (
                          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-bold text-slate-500">
                            {result.exchange}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm font-semibold leading-5 text-slate-700">{result.companyName}</p>
                      <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                        {[result.sector, result.industry].filter(Boolean).join(" · ") || "상세 정보는 진단 화면에서 확인"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-bold text-blue-800">
                      선택
                    </span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3 rounded-md border border-dashed border-slate-300 bg-white px-3 py-4 text-sm font-semibold leading-6 text-slate-600">
              {isSearching ? (
                "후보를 찾는 중입니다."
              ) : (
                <>
                  <span className="font-bold text-ink">{searchedQuery}</span>와 일치하는 후보를 찾지 못했습니다. 기업명 일부나
                  야후 파이낸스 심볼로 다시 검색해 주세요.
                </>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

const monitoringPriorityClass: Record<MonitoringPriority, string> = {
  높음: "border-red-200 bg-red-50 text-red-800",
  중간: "border-amber-200 bg-amber-50 text-amber-800",
  낮음: "border-teal-200 bg-teal-50 text-teal-800"
};

const csvNoticeClass: Record<NonNullable<CsvNotice>["tone"], string> = {
  success: "border-teal-100 bg-teal-50 text-teal-800",
  warning: "border-amber-100 bg-amber-50 text-amber-800",
  error: "border-red-100 bg-red-50 text-red-800"
};

function createHoldingId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `holding-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createPortfolioId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `portfolio-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizePortfolioName(value: string) {
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

function parsePositiveNumber(value: string) {
  const parsed = Number(value.replaceAll(",", "").trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseOptionalPositiveNumber(value: string) {
  if (!value.trim()) return null;
  return parsePositiveNumber(value);
}

function parseNonNegativeNumber(value: string) {
  const trimmed = value.replaceAll(",", "").trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function normalizeStoredHolding(item: unknown): PortfolioHolding | null {
  if (!item || typeof item !== "object") return null;

  const source = item as Partial<PortfolioHolding>;
  const ticker = typeof source.ticker === "string" ? normalizeTicker(source.ticker) : "";
  const quantity = Number(source.quantity);
  const averageBuyPrice = Number(source.averageBuyPrice);
  const currency = isCurrencyCode(source.currency) ? source.currency : "USD";
  const averageFxRate = Number(source.averageFxRate);
  const now = new Date().toISOString();

  if (!ticker || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(averageBuyPrice) || averageBuyPrice <= 0) {
    return null;
  }

  return {
    id: typeof source.id === "string" && source.id ? source.id : createHoldingId(),
    ticker,
    quantity,
    averageBuyPrice,
    currency,
    averageFxRate: Number.isFinite(averageFxRate) && averageFxRate > 0 ? averageFxRate : null,
    memo: typeof source.memo === "string" ? source.memo : "",
    createdAt: typeof source.createdAt === "string" ? source.createdAt : now,
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : now
  };
}

function parseStoredHoldings(rawValue: string | null): PortfolioHolding[] {
  if (!rawValue) return [];

  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) return [];

    return parsed.map(normalizeStoredHolding).filter((item): item is PortfolioHolding => item !== null);
  } catch {
    return [];
  }
}

function createPortfolioProfile(name: string, holdings: PortfolioHolding[] = []): PortfolioProfile {
  const now = new Date().toISOString();

  return {
    id: createPortfolioId(),
    name: normalizePortfolioName(name) || "기본 포트폴리오",
    holdings: sortHoldings(holdings),
    createdAt: now,
    updatedAt: now
  };
}

export function parseStoredPortfolioWorkspace(rawValue: string | null, legacyRawValue: string | null = null): PortfolioWorkspace {
  const legacyHoldings = parseStoredHoldings(legacyRawValue);

  if (rawValue) {
    try {
      const parsed = JSON.parse(rawValue) as {
        activePortfolioId?: unknown;
        portfolios?: unknown[];
      };

      if (parsed && typeof parsed === "object" && Array.isArray(parsed.portfolios)) {
        const portfolios = parsed.portfolios
          .map((item: unknown): PortfolioProfile | null => {
            if (!item || typeof item !== "object") return null;
            const source = item as Partial<PortfolioProfile>;
            const name = typeof source.name === "string" ? normalizePortfolioName(source.name) : "";
            const holdings = Array.isArray(source.holdings)
              ? source.holdings.map(normalizeStoredHolding).filter((holding): holding is PortfolioHolding => holding !== null)
              : [];
            const now = new Date().toISOString();

            if (!name) return null;

            return {
              id: typeof source.id === "string" && source.id ? source.id : createPortfolioId(),
              name,
              holdings: sortHoldings(holdings),
              createdAt: typeof source.createdAt === "string" ? source.createdAt : now,
              updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : now
            };
          })
          .filter((item: PortfolioProfile | null): item is PortfolioProfile => item !== null);

        if (portfolios.length > 0) {
          const requestedActiveId = typeof parsed.activePortfolioId === "string" ? parsed.activePortfolioId : "";
          const activePortfolioId = portfolios.some((portfolio) => portfolio.id === requestedActiveId)
            ? requestedActiveId
            : portfolios[0].id;

          return {
            activePortfolioId,
            portfolios
          };
        }
      }
    } catch {
      // Fall through to legacy migration.
    }
  }

  const defaultPortfolio = createPortfolioProfile("기본 포트폴리오", legacyHoldings);

  return {
    activePortfolioId: defaultPortfolio.id,
    portfolios: [defaultPortfolio]
  };
}

function sortHoldings(holdings: PortfolioHolding[]) {
  return [...holdings].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

function getActivePortfolio(workspace: PortfolioWorkspace) {
  return workspace.portfolios.find((portfolio) => portfolio.id === workspace.activePortfolioId) ?? workspace.portfolios[0] ?? null;
}

export function updateActivePortfolioHoldings(
  workspace: PortfolioWorkspace,
  updater: (holdings: PortfolioHolding[]) => PortfolioHolding[]
): PortfolioWorkspace {
  const activePortfolio = getActivePortfolio(workspace);
  if (!activePortfolio) return workspace;

  const now = new Date().toISOString();
  const nextPortfolios = workspace.portfolios.map((portfolio) =>
    portfolio.id === activePortfolio.id
      ? {
          ...portfolio,
          holdings: sortHoldings(updater(portfolio.holdings)),
          updatedAt: now
        }
      : portfolio
  );

  return {
    activePortfolioId: activePortfolio.id,
    portfolios: nextPortfolios
  };
}

export function mergePortfolioHoldings(
  currentHoldings: PortfolioHolding[],
  importedHoldings: PortfolioHolding[]
): PortfolioHoldingMergeResult {
  const incomingByTicker = new Map(
    importedHoldings.map((holding) => [
      normalizeTicker(holding.ticker),
      {
        ...holding,
        ticker: normalizeTicker(holding.ticker)
      }
    ])
  );
  let updatedCount = 0;

  const updatedHoldings = currentHoldings.map((holding) => {
    const key = normalizeTicker(holding.ticker);
    const imported = incomingByTicker.get(key);

    if (!imported) {
      return holding;
    }

    incomingByTicker.delete(key);
    updatedCount += 1;

    return {
      ...holding,
      ticker: imported.ticker,
      quantity: imported.quantity,
      averageBuyPrice: imported.averageBuyPrice,
      currency: imported.currency,
      averageFxRate: imported.averageFxRate ?? null,
      memo: holding.memo || imported.memo,
      updatedAt: imported.updatedAt
    };
  });
  const newHoldings = Array.from(incomingByTicker.values());

  return {
    holdings: [...newHoldings, ...updatedHoldings],
    addedCount: newHoldings.length,
    updatedCount
  };
}

async function fetchStockSnapshot(ticker: string, signal: AbortSignal): Promise<SnapshotEntry> {
  const response = await fetch(`/api/stocks/${encodeURIComponent(ticker)}`, { signal });

  if (!response.ok) {
    return {
      status: "error",
      message: response.status === 404 ? "종목 데이터를 찾을 수 없습니다." : "종목 데이터를 불러오지 못했습니다."
    };
  }

  const data = await response.json();
  const stock = data?.stock;
  const scoring = data?.scoring;
  const rating = scoring?.rating;
  const isScoringApplicable = scoring?.isScoringApplicable !== false;
  const normalizedAssetType = normalizeAssetType(stock?.assetType);
  const assetType = normalizedAssetType === "unknown" && isScoringApplicable ? "equity" : normalizedAssetType;
  const positiveSignals = Array.isArray(scoring?.positiveSignals)
    ? scoring.positiveSignals.filter((signal: unknown): signal is string => typeof signal === "string")
    : [];
  const riskSignals = Array.isArray(scoring?.riskSignals)
    ? scoring.riskSignals.filter((signal: unknown): signal is string => typeof signal === "string")
    : [];
  const etfTopHoldings = normalizeEtfTopHoldings(stock?.etfProfile?.topHoldings);
  const priceHistory = normalizePriceHistory(stock?.historical?.price);

  if (
    !stock ||
    typeof stock.ticker !== "string" ||
    typeof stock.companyName !== "string" ||
    typeof stock.sector !== "string" ||
    typeof stock.industry !== "string" ||
    !isCurrencyCode(stock.currency) ||
    !Number.isFinite(Number(stock.price)) ||
    typeof stock.dataDate !== "string" ||
    !isRating(rating) ||
    !Number.isFinite(Number(scoring?.attractivenessScore)) ||
    !Number.isFinite(Number(scoring?.riskScore)) ||
    !Number.isFinite(Number(scoring?.valuationScore))
  ) {
    return {
      status: "error",
      message: "종목 응답 형식이 올바르지 않습니다."
    };
  }

  return {
    status: "loaded",
    data: {
      ticker: stock.ticker,
      companyName: stock.companyName,
      sector: stock.sector,
      industry: stock.industry,
      assetType,
      isScoringApplicable,
      price: Number(stock.price),
      currency: stock.currency,
      rating,
      attractivenessScore: Number(scoring.attractivenessScore),
      riskScore: Number(scoring.riskScore),
      positiveSignalCount: positiveSignals.length,
      riskSignalCount: isScoringApplicable ? riskSignals.length : 0,
      riskSignals: isScoringApplicable ? riskSignals.slice(0, 5) : [],
      etfTopHoldings,
      priceHistory,
      monitoringItems: isScoringApplicable ? buildMonitoringChecklist(stock as StockData, scoring as ScoringResult) : [],
      dataDate: stock.dataDate
    }
  };
}

export function buildPortfolioRows(holdings: PortfolioHolding[], snapshots: SnapshotMap): PortfolioRow[] {
  const baseRows = holdings.map((holding): PortfolioRow => {
    const snapshotEntry = snapshots[normalizeTicker(holding.ticker)];
    const investedValue = holding.quantity * holding.averageBuyPrice;

    if (!snapshotEntry) {
      return {
        holding,
        snapshotStatus: "loading",
        investedValue,
        currentValue: null,
        currentCurrency: holding.currency,
        isComparable: false,
        gainLoss: null,
        gainLossPercent: null,
        weightPercent: null
      };
    }

    if (snapshotEntry.status === "error") {
      return {
        holding,
        snapshotStatus: "error",
        snapshotMessage: snapshotEntry.message,
        investedValue,
        currentValue: null,
        currentCurrency: holding.currency,
        isComparable: false,
        gainLoss: null,
        gainLossPercent: null,
        weightPercent: null
      };
    }

    const snapshot = snapshotEntry.data;
    const currentValue = holding.quantity * snapshot.price;
    const isComparable = snapshot.currency === holding.currency;
    const gainLoss = isComparable ? currentValue - investedValue : null;
    const gainLossPercent = isComparable && investedValue > 0 && gainLoss !== null ? (gainLoss / investedValue) * 100 : null;

    return {
      holding,
      snapshot,
      snapshotStatus: "loaded",
      investedValue,
      currentValue,
      currentCurrency: snapshot.currency,
      isComparable,
      gainLoss,
      gainLossPercent,
      weightPercent: null
    };
  });

  const currentTotals = baseRows.reduce(
    (acc, row) => {
      if (row.currentValue !== null) {
        acc[row.currentCurrency] += row.currentValue;
      }
      return acc;
    },
    { USD: 0, KRW: 0 }
  );

  return baseRows.map((row) => ({
    ...row,
    weightPercent:
      row.currentValue !== null && currentTotals[row.currentCurrency] > 0
        ? (row.currentValue / currentTotals[row.currentCurrency]) * 100
        : null
  }));
}

export function buildCurrencySummaries(rows: PortfolioRow[]): CurrencySummary[] {
  return currencyCodes.map((currency) => {
    const rowsByHoldingCurrency = rows.filter((row) => row.holding.currency === currency);
    const comparableRows = rowsByHoldingCurrency.filter((row) => row.isComparable && row.currentValue !== null);
    const investedValue = rowsByHoldingCurrency.reduce((sum, row) => sum + row.investedValue, 0);
    const comparableInvestedValue = comparableRows.reduce((sum, row) => sum + row.investedValue, 0);
    const currentValue = comparableRows.reduce((sum, row) => sum + (row.currentValue ?? 0), 0);
    const gainLoss = comparableRows.length > 0 ? currentValue - comparableInvestedValue : null;
    const gainLossPercent =
      gainLoss !== null && comparableInvestedValue > 0 ? (gainLoss / comparableInvestedValue) * 100 : null;
    const issueCount = rowsByHoldingCurrency.length - comparableRows.length;

    return {
      currency,
      positionCount: rowsByHoldingCurrency.length,
      pricedCount: comparableRows.length,
      investedValue,
      comparableInvestedValue,
      currentValue,
      gainLoss,
      gainLossPercent,
      issueCount
    };
  });
}

export function buildFxSummary(rows: PortfolioRow[], usdKrwRate: number | null): FxSummary | null {
  if (!usdKrwRate || !Number.isFinite(usdKrwRate) || usdKrwRate <= 0) {
    return null;
  }

  const convertedRows = rows
    .filter((row) => row.snapshotStatus === "loaded" && row.currentValue !== null)
    .flatMap((row): FxConvertedRow[] => {
      const currentValue = row.currentValue ?? 0;

      if (row.currentCurrency === "KRW") {
        const investedValueKrw = row.isComparable ? row.investedValue : null;
        const stockGainKrw = investedValueKrw === null ? null : currentValue - investedValueKrw;

        return [
          {
            row,
            currentValueKrw: currentValue,
            investedValueKrw,
            stockGainKrw,
            fxGainKrw: investedValueKrw === null ? null : 0,
            totalGainKrw: stockGainKrw,
            totalGainPercent:
              investedValueKrw !== null && investedValueKrw > 0 && stockGainKrw !== null
                ? (stockGainKrw / investedValueKrw) * 100
                : null,
            averageFxRate: null
          }
        ];
      }

      if (row.currentCurrency === "USD") {
        const currentValueKrw = currentValue * usdKrwRate;
        const averageFxRate = row.holding.currency === "USD" ? row.holding.averageFxRate ?? null : null;

        if (!averageFxRate || !Number.isFinite(averageFxRate) || averageFxRate <= 0) {
          return [
            {
              row,
              currentValueKrw,
              investedValueKrw: null,
              stockGainKrw: null,
              fxGainKrw: null,
              totalGainKrw: null,
              totalGainPercent: null,
              averageFxRate: null
            }
          ];
        }

        const investedValueKrw = row.investedValue * averageFxRate;
        const stockGainKrw = (currentValue - row.investedValue) * averageFxRate;
        const fxGainKrw = currentValue * (usdKrwRate - averageFxRate);
        const totalGainKrw = currentValueKrw - investedValueKrw;

        return [
          {
            row,
            currentValueKrw,
            investedValueKrw,
            stockGainKrw,
            fxGainKrw,
            totalGainKrw,
            totalGainPercent: investedValueKrw > 0 ? (totalGainKrw / investedValueKrw) * 100 : null,
            averageFxRate
          }
        ];
      }

      return [];
    });
  const gainEligibleRows = convertedRows.filter((row) => row.investedValueKrw !== null);
  const investedValueKrw = gainEligibleRows.reduce((sum, row) => sum + (row.investedValueKrw ?? 0), 0);
  const totalGainKrw = gainEligibleRows.reduce((sum, row) => sum + (row.totalGainKrw ?? 0), 0);

  return {
    usdKrwRate,
    totalCurrentValueKrw: convertedRows.reduce((sum, row) => sum + row.currentValueKrw, 0),
    krwCurrentValue: convertedRows
      .filter((row) => row.row.currentCurrency === "KRW")
      .reduce((sum, row) => sum + row.currentValueKrw, 0),
    usdCurrentValueKrw: convertedRows
      .filter((row) => row.row.currentCurrency === "USD")
      .reduce((sum, row) => sum + row.currentValueKrw, 0),
    investedValueKrw,
    stockGainKrw: gainEligibleRows.reduce((sum, row) => sum + (row.stockGainKrw ?? 0), 0),
    fxGainKrw: gainEligibleRows.reduce((sum, row) => sum + (row.fxGainKrw ?? 0), 0),
    totalGainKrw,
    totalGainPercent: investedValueKrw > 0 ? (totalGainKrw / investedValueKrw) * 100 : null,
    gainEligibleCount: gainEligibleRows.length,
    missingAverageFxCount: convertedRows.filter((row) => row.row.currentCurrency === "USD" && row.investedValueKrw === null).length,
    rows: convertedRows
  };
}

export function buildHoldingAllocations(rows: PortfolioRow[]): AllocationItem[] {
  return rows
    .filter((row) => row.currentValue !== null && row.weightPercent !== null)
    .map((row) => ({
      key: row.holding.id,
      label: row.holding.ticker,
      detail: row.snapshot?.companyName ?? "종목 정보 확인 중",
      currency: row.currentCurrency,
      value: row.currentValue ?? 0,
      percent: row.weightPercent ?? 0
    }))
    .sort((left, right) => right.value - left.value);
}

export function buildSectorAllocations(rows: PortfolioRow[]): AllocationItem[] {
  const currentTotals = rows.reduce(
    (acc, row) => {
      if (row.currentValue !== null) {
        acc[row.currentCurrency] += row.currentValue;
      }
      return acc;
    },
    { USD: 0, KRW: 0 }
  );
  const sectorMap = new Map<string, { label: string; currency: CurrencyCode; value: number; count: number }>();

  rows.forEach((row) => {
    if (row.currentValue === null) return;
    const label = row.snapshot?.sector || "섹터 미확인";
    const key = `${row.currentCurrency}-${label}`;
    const existing = sectorMap.get(key);

    if (existing) {
      existing.value += row.currentValue;
      existing.count += 1;
    } else {
      sectorMap.set(key, {
        label,
        currency: row.currentCurrency,
        value: row.currentValue,
        count: 1
      });
    }
  });

  return Array.from(sectorMap.entries())
    .map(([key, item]) => ({
      key,
      label: item.label,
      detail: `${item.count}개 종목`,
      currency: item.currency,
      value: item.value,
      percent: currentTotals[item.currency] > 0 ? (item.value / currentTotals[item.currency]) * 100 : 0
    }))
    .sort((left, right) => right.value - left.value);
}

export function buildPortfolioHeatmapGroups(rows: PortfolioRow[]): PortfolioHeatmapGroup[] {
  const currentTotals = rows.reduce(
    (acc, row) => {
      if (row.snapshotStatus === "loaded" && row.currentValue !== null) {
        acc[row.currentCurrency] += row.currentValue;
      }
      return acc;
    },
    { USD: 0, KRW: 0 }
  );
  const groupMap = new Map<string, PortfolioHeatmapGroup>();

  rows.forEach((row) => {
    if (row.snapshotStatus !== "loaded" || row.currentValue === null) return;

    const currencyTotal = currentTotals[row.currentCurrency];
    if (currencyTotal <= 0) return;

    const isFundLike = row.snapshot ? !row.snapshot.isScoringApplicable : false;
    const sector = isFundLike && row.snapshot ? getAssetTypeLabel(row.snapshot.assetType) : row.snapshot?.sector || "섹터 미확인";
    const key = `${row.currentCurrency}-${sector}`;
    const tile: PortfolioHeatmapTile = {
      key: row.holding.id,
      ticker: row.holding.ticker,
      companyName: row.snapshot?.companyName ?? "종목 정보 확인 중",
      sector,
      currency: row.currentCurrency,
      value: row.currentValue,
      weightPercent: (row.currentValue / currencyTotal) * 100,
      gainLossPercent: row.isComparable ? row.gainLossPercent : null,
      isComparable: row.isComparable,
      isFundLike
    };
    const existing = groupMap.get(key);

    if (existing) {
      existing.value += row.currentValue;
      existing.tiles.push(tile);
    } else {
      groupMap.set(key, {
        key,
        sector,
        currency: row.currentCurrency,
        value: row.currentValue,
        percent: 0,
        tiles: [tile]
      });
    }
  });

  return Array.from(groupMap.values())
    .map((group) => ({
      ...group,
      percent: currentTotals[group.currency] > 0 ? (group.value / currentTotals[group.currency]) * 100 : 0,
      tiles: group.tiles.sort((left, right) => right.value - left.value)
    }))
    .sort((left, right) => {
      if (left.currency !== right.currency) {
        return left.currency.localeCompare(right.currency);
      }
      return right.value - left.value;
    });
}

const alertSeverityRank: Record<PortfolioAlertSeverity, number> = {
  high: 0,
  warning: 1,
  info: 2
};

export function buildPortfolioAlerts(
  rows: PortfolioRow[],
  settings: PortfolioAlertSettings = defaultAlertSettings
): PortfolioAlert[] {
  const alerts: PortfolioAlert[] = [];
  const heldTickerSet = new Set(rows.map((row) => normalizeTicker(row.holding.ticker)));

  rows.forEach((row) => {
    const ticker = row.holding.ticker;

    if (row.snapshotStatus === "error") {
      alerts.push({
        id: `${row.holding.id}-snapshot-error`,
        ticker,
        title: "현재가 연결 실패",
        description: row.snapshotMessage ?? "종목 데이터를 불러오지 못했습니다.",
        severity: "warning",
        metric: "데이터",
        action: "티커가 맞는지 확인하거나 현재가를 새로고침하세요."
      });
      return;
    }

    if (row.snapshotStatus !== "loaded" || !row.snapshot) {
      return;
    }

    if (row.weightPercent !== null && row.weightPercent >= settings.maxPositionWeightPercent) {
      alerts.push({
        id: `${row.holding.id}-weight`,
        ticker,
        title: "단일 종목 비중 초과",
        description: `${ticker} 비중이 ${formatPercentValue(row.weightPercent)}로 기준 ${formatPercentValue(
          settings.maxPositionWeightPercent
        )}를 넘었습니다.`,
        severity: row.weightPercent >= settings.maxPositionWeightPercent * 1.5 ? "high" : "warning",
        metric: "비중",
        action: "리밸런싱 시뮬레이터에서 목표 비중을 낮춰보세요."
      });
    }

    if (row.isComparable && row.gainLossPercent !== null && row.gainLossPercent <= -settings.lossAlertPercent) {
      alerts.push({
        id: `${row.holding.id}-loss`,
        ticker,
        title: "손실률 기준 도달",
        description: `${ticker} 손실률이 ${formatPercentValue(row.gainLossPercent)}로 기준 -${formatPercentValue(
          settings.lossAlertPercent
        )} 이하입니다.`,
        severity: row.gainLossPercent <= -settings.lossAlertPercent * 2 ? "high" : "warning",
        metric: "손실률",
        action: "손실 원인이 가격, 환율, 진단 위험 중 어디에서 왔는지 확인하세요."
      });
    }

    if (row.snapshot.isScoringApplicable && row.snapshot.riskScore >= settings.riskScoreThreshold) {
      alerts.push({
        id: `${row.holding.id}-risk-score`,
        ticker,
        title: "건강진단 위험도 기준 초과",
        description: `${ticker} 위험도 점수가 ${row.snapshot.riskScore}점으로 기준 ${settings.riskScoreThreshold}점을 넘었습니다.`,
        severity: row.snapshot.riskScore >= Math.min(100, settings.riskScoreThreshold + 15) ? "high" : "warning",
        metric: "위험도",
        action: "종목 상세의 위험 신호와 점수 분해 설명을 먼저 확인하세요."
      });
    }

    if (row.snapshot.isScoringApplicable && row.snapshot.riskSignalCount >= settings.riskSignalCountThreshold) {
      alerts.push({
        id: `${row.holding.id}-risk-signals`,
        ticker,
        title: "위험 신호 다수 감지",
        description: `${ticker} 위험 신호가 ${row.snapshot.riskSignalCount}건으로 기준 ${settings.riskSignalCountThreshold}건 이상입니다.`,
        severity: "warning",
        metric: "위험 신호",
        action: "반복되는 위험 신호가 밸류에이션, 현금흐름, 부채 중 어디인지 확인하세요."
      });
    }

    if (!row.isComparable) {
      alerts.push({
        id: `${row.holding.id}-currency-mismatch`,
        ticker,
        title: "매수 통화와 현재가 통화 불일치",
        description: `매수 통화는 ${row.holding.currency}, 현재가 통화는 ${row.currentCurrency}입니다. 기본 손익 계산에서 제외됩니다.`,
        severity: "info",
        metric: "통화",
        action: "환율 반영 손익 패널에서 원화 환산 기준으로 확인하세요."
      });
    }

    if (row.currentCurrency === "USD" && row.holding.currency === "USD" && !row.holding.averageFxRate) {
      alerts.push({
        id: `${row.holding.id}-missing-fx`,
        ticker,
        title: "평균 매수 환율 미입력",
        description: `${ticker}의 평균 매수 환율이 없어 주가 손익과 환율 손익 분리가 제한됩니다.`,
        severity: "info",
        metric: "환율",
        action: "보유 종목 수정에서 평균 매수 환율을 입력하세요."
      });
    }

    if (!row.snapshot.isScoringApplicable && row.snapshot.etfTopHoldings && row.snapshot.etfTopHoldings.length > 0) {
      const overlapHoldings = row.snapshot.etfTopHoldings.filter((holding) => heldTickerSet.has(normalizeTicker(holding.symbol)));

      if (overlapHoldings.length > 0) {
        alerts.push({
          id: `${row.holding.id}-etf-overlap`,
          ticker,
          title: "ETF 구성 종목 중복 노출",
          description: `${ticker} 안의 ${overlapHoldings
            .slice(0, 3)
            .map((holding) => holding.symbol)
            .join(", ")}${overlapHoldings.length > 3 ? ` 외 ${overlapHoldings.length - 3}개` : ""}가 직접 보유 종목과 겹칩니다.`,
          severity: "info",
          metric: "ETF 중복",
          action: "ETF 카드의 상위 구성 종목과 포트폴리오 기준 간접 노출을 확인하세요."
        });
      }
    }
  });

  return alerts.sort((left, right) => {
    const severityGap = alertSeverityRank[left.severity] - alertSeverityRank[right.severity];
    if (severityGap !== 0) return severityGap;
    return left.ticker.localeCompare(right.ticker);
  });
}

export function buildRiskWatchItems(rows: PortfolioRow[]): RiskWatchItem[] {
  return rows
    .filter((row) => row.snapshotStatus === "loaded" && row.snapshot?.isScoringApplicable)
    .map((row) => ({
      row,
      priorityScore:
        (row.snapshot?.riskScore ?? 0) * 10 +
        (row.snapshot?.riskSignalCount ?? 0) * 8 +
        (row.weightPercent ?? 0) +
        (row.snapshot?.rating === "고위험" ? 80 : 0) +
        (row.snapshot?.rating === "매력 낮음" ? 40 : 0)
    }))
    .sort((left, right) => {
      const riskScoreGap = (right.row.snapshot?.riskScore ?? 0) - (left.row.snapshot?.riskScore ?? 0);
      if (riskScoreGap !== 0) return riskScoreGap;
      const signalGap = (right.row.snapshot?.riskSignalCount ?? 0) - (left.row.snapshot?.riskSignalCount ?? 0);
      if (signalGap !== 0) return signalGap;
      return right.priorityScore - left.priorityScore;
    })
    .slice(0, 3);
}

export function buildPortfolioMonitoringItems(rows: PortfolioRow[]): PortfolioMonitoringItem[] {
  return rows
    .flatMap((row) =>
      row.snapshot?.isScoringApplicable
        ? row.snapshot.monitoringItems.map((item) => ({
            row,
            item,
            priorityScore:
              monitoringPriorityRank[item.priority] * 1000 -
              (row.snapshot?.riskScore ?? 0) -
              (row.weightPercent ?? 0) / 10 +
              item.order / 100
          }))
        : []
    )
    .sort((left, right) => {
      const priorityGap = monitoringPriorityRank[left.item.priority] - monitoringPriorityRank[right.item.priority];
      if (priorityGap !== 0) return priorityGap;
      const riskGap = (right.row.snapshot?.riskScore ?? 0) - (left.row.snapshot?.riskScore ?? 0);
      if (riskGap !== 0) return riskGap;
      const weightGap = (right.row.weightPercent ?? 0) - (left.row.weightPercent ?? 0);
      if (weightGap !== 0) return weightGap;
      return left.item.order - right.item.order;
    })
    .slice(0, 8);
}

function getLevelByThresholds(value: number, watch: number, warning: number, high: number): ConcentrationLevel {
  if (value >= high) return "high";
  if (value >= warning) return "warning";
  if (value >= watch) return "watch";
  return "none";
}

function getRiskLevelByScore(score: number): ConcentrationLevel {
  if (score >= 70) return "high";
  if (score >= 45) return "warning";
  if (score >= 25) return "watch";
  return "none";
}

function buildReturnMap(priceHistory: HistoricalPricePoint[] | undefined): Map<string, number> {
  const points = normalizePriceHistory(priceHistory).slice(-36);
  const returns = new Map<string, number>();

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];

    if (previous.value > 0) {
      returns.set(current.date, current.value / previous.value - 1);
    }
  }

  return returns;
}

function calculateCorrelation(left: number[], right: number[]): number | null {
  if (left.length !== right.length || left.length < 6) return null;

  const leftAverage = left.reduce((sum, value) => sum + value, 0) / left.length;
  const rightAverage = right.reduce((sum, value) => sum + value, 0) / right.length;
  let covariance = 0;
  let leftVariance = 0;
  let rightVariance = 0;

  left.forEach((leftValue, index) => {
    const leftDiff = leftValue - leftAverage;
    const rightDiff = right[index] - rightAverage;
    covariance += leftDiff * rightDiff;
    leftVariance += leftDiff * leftDiff;
    rightVariance += rightDiff * rightDiff;
  });

  if (leftVariance === 0 || rightVariance === 0) return null;
  return covariance / Math.sqrt(leftVariance * rightVariance);
}

function buildCorrelationPairs(rows: PortfolioRow[]): CorrelationPair[] {
  const returnMaps = rows
    .filter((row) => row.snapshot?.priceHistory && row.snapshot.priceHistory.length >= 7 && row.weightPercent !== null)
    .map((row) => ({
      row,
      returns: buildReturnMap(row.snapshot?.priceHistory)
    }))
    .filter((item) => item.returns.size >= 6);
  const pairs: CorrelationPair[] = [];

  for (let leftIndex = 0; leftIndex < returnMaps.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < returnMaps.length; rightIndex += 1) {
      const left = returnMaps[leftIndex];
      const right = returnMaps[rightIndex];
      const sharedDates = Array.from(left.returns.keys()).filter((date) => right.returns.has(date));
      const leftReturns = sharedDates.map((date) => left.returns.get(date) ?? 0);
      const rightReturns = sharedDates.map((date) => right.returns.get(date) ?? 0);
      const correlation = calculateCorrelation(leftReturns, rightReturns);

      if (correlation === null || !Number.isFinite(correlation)) continue;

      pairs.push({
        leftTicker: left.row.holding.ticker,
        rightTicker: right.row.holding.ticker,
        correlation,
        combinedWeightPercent: (left.row.weightPercent ?? 0) + (right.row.weightPercent ?? 0),
        sharedPeriods: sharedDates.length
      });
    }
  }

  return pairs.sort((left, right) => {
    const correlationGap = right.correlation - left.correlation;
    if (correlationGap !== 0) return correlationGap;
    return right.combinedWeightPercent - left.combinedWeightPercent;
  });
}

export function buildPortfolioRiskProfile(rows: PortfolioRow[], currency: CurrencyCode): PortfolioRiskProfile {
  const eligibleRows = rows.filter((row) => row.snapshotStatus === "loaded" && row.currentCurrency === currency && row.currentValue !== null);
  const currentTotal = eligibleRows.reduce((sum, row) => sum + (row.currentValue ?? 0), 0);
  const holdingAllocations = buildHoldingAllocations(eligibleRows).filter((item) => item.currency === currency);
  const sectorAllocations = buildSectorAllocations(eligibleRows).filter((item) => item.currency === currency);
  const largestPosition = holdingAllocations[0] ?? null;
  const largestSector = sectorAllocations[0] ?? null;
  const topThreeWeightPercent =
    holdingAllocations.length > 0 ? holdingAllocations.slice(0, 3).reduce((sum, item) => sum + item.percent, 0) : null;
  const correlationPairs = buildCorrelationPairs(eligibleRows);
  const averageCorrelation =
    correlationPairs.length > 0
      ? correlationPairs.reduce((sum, pair) => sum + pair.correlation, 0) / correlationPairs.length
      : null;
  const highCorrelationPairs = correlationPairs.filter((pair) => pair.correlation >= 0.75).slice(0, 5);
  const priceHistoryCoverage = {
    availableRows: eligibleRows.filter((row) => (row.snapshot?.priceHistory?.length ?? 0) >= 7).length,
    totalRows: eligibleRows.length
  };
  const signals: PortfolioRiskProfile["signals"] = [];
  let riskScore = 0;

  const largestPositionWeight = largestPosition?.percent ?? 0;
  const largestPositionLevel = getLevelByThresholds(largestPositionWeight, 20, 30, 40);
  if (largestPositionLevel !== "none" && largestPosition) {
    riskScore += largestPositionLevel === "high" ? 35 : largestPositionLevel === "warning" ? 25 : 15;
    signals.push({
      title: "단일 종목 집중",
      description: `${largestPosition.label} 비중이 ${formatPercentValue(largestPosition.percent)}입니다. 한 종목 변동이 포트폴리오 전체에 크게 반영될 수 있습니다.`,
      level: largestPositionLevel
    });
  }

  const topThreeLevel = topThreeWeightPercent === null ? "none" : getLevelByThresholds(topThreeWeightPercent, 50, 65, 80);
  if (topThreeLevel !== "none" && topThreeWeightPercent !== null) {
    riskScore += topThreeLevel === "high" ? 25 : topThreeLevel === "warning" ? 15 : 8;
    signals.push({
      title: "상위 3종목 쏠림",
      description: `상위 3종목 합산 비중이 ${formatPercentValue(topThreeWeightPercent)}입니다. 종목 수보다 실제 비중 분산이 중요합니다.`,
      level: topThreeLevel
    });
  }

  const largestSectorWeight = largestSector?.percent ?? 0;
  const sectorLevel = getLevelByThresholds(largestSectorWeight, 35, 50, 70);
  if (sectorLevel !== "none" && largestSector) {
    riskScore += sectorLevel === "high" ? 25 : sectorLevel === "warning" ? 15 : 8;
    signals.push({
      title: "섹터 집중",
      description: `${largestSector.label} 섹터 비중이 ${formatPercentValue(largestSector.percent)}입니다. 같은 업황에 동시에 흔들릴 수 있습니다.`,
      level: sectorLevel
    });
  }

  const correlationLevel =
    averageCorrelation === null ? "none" : getLevelByThresholds(averageCorrelation, 0.45, 0.65, 0.8);
  if (correlationLevel !== "none" && averageCorrelation !== null) {
    riskScore += correlationLevel === "high" ? 25 : correlationLevel === "warning" ? 15 : 8;
    signals.push({
      title: "동시 하락 가능성",
      description: `가격 히스토리 기준 평균 상관관계가 ${averageCorrelation.toFixed(2)}입니다. 숫자가 높을수록 같이 움직이는 경향이 큽니다.`,
      level: correlationLevel
    });
  }

  if (highCorrelationPairs.length > 0) {
    riskScore += Math.min(10, highCorrelationPairs.length * 3);
  }

  if (eligibleRows.length > 0 && signals.length === 0) {
    signals.push({
      title: "큰 쏠림 신호 없음",
      description: "현재 규칙 기준으로 단일 종목, 상위 3종목, 섹터, 상관관계 쏠림이 과도하게 감지되지는 않았습니다.",
      level: "none"
    });
  }

  const clampedRiskScore = Math.max(0, Math.min(100, Math.round(riskScore)));

  return {
    currency,
    rows: eligibleRows,
    currentTotal,
    riskScore: clampedRiskScore,
    riskLevel: getRiskLevelByScore(clampedRiskScore),
    largestPosition,
    topThreeWeightPercent,
    largestSector,
    averageCorrelation,
    correlationPairCount: correlationPairs.length,
    highCorrelationPairs,
    priceHistoryCoverage,
    signals
  };
}

const getConcentrationLevel = (weightPercent: number): ConcentrationLevel => {
  if (weightPercent >= 40) return "high";
  if (weightPercent >= 30) return "warning";
  if (weightPercent >= 20) return "watch";
  return "none";
};

const getConcentrationMessage = (level: ConcentrationLevel, maxTargetWeightPercent: number) => {
  if (level === "high") {
    return `리밸런싱 후 단일 종목 목표 비중이 ${formatPercentValue(maxTargetWeightPercent)}입니다. 40% 이상 집중 구간입니다.`;
  }
  if (level === "warning") {
    return `리밸런싱 후 단일 종목 목표 비중이 ${formatPercentValue(maxTargetWeightPercent)}입니다. 30% 이상이면 집중도를 확인해야 합니다.`;
  }
  if (level === "watch") {
    return `리밸런싱 후 단일 종목 목표 비중이 ${formatPercentValue(maxTargetWeightPercent)}입니다. 20% 이상 비중은 주기적으로 점검하세요.`;
  }
  return null;
};

export function buildRebalancePlan(
  rows: PortfolioRow[],
  currency: CurrencyCode,
  targets: RebalanceTarget[],
  cashAmount = 0
): RebalancePlan {
  const targetMap = new Map(targets.map((target) => [target.holdingId, clampPercent(target.targetWeightPercent)]));
  const eligibleRows = rows.filter((row) => row.snapshotStatus === "loaded" && row.currentCurrency === currency && row.currentValue !== null);
  const currentTotal = eligibleRows.reduce((sum, row) => sum + (row.currentValue ?? 0), 0);
  const safeCashAmount = Math.max(0, Number.isFinite(cashAmount) ? cashAmount : 0);
  const targetTotal = currentTotal + safeCashAmount;
  const tradeThreshold = Math.max(0.01, targetTotal * 0.0001);
  const planRows = eligibleRows.map((row): RebalancePlanRow => {
    const currentAmount = row.currentValue ?? 0;
    const currentWeightPercent = currentTotal > 0 ? (currentAmount / currentTotal) * 100 : 0;
    const targetWeightPercent = targetMap.get(row.holding.id) ?? 0;
    const targetAmount = targetTotal * (targetWeightPercent / 100);
    const tradeAmount = targetAmount - currentAmount;
    const action: RebalanceAction =
      Math.abs(tradeAmount) <= tradeThreshold ? "hold" : tradeAmount > 0 ? "buy" : "sell";

    return {
      row,
      currentAmount,
      currentWeightPercent,
      targetWeightPercent,
      targetAmount,
      tradeAmount,
      estimatedWeightPercent: targetTotal > 0 ? (targetAmount / targetTotal) * 100 : 0,
      action
    };
  });
  const targetWeightTotal = planRows.reduce((sum, row) => sum + row.targetWeightPercent, 0);
  const buyAmount = planRows.reduce((sum, row) => sum + Math.max(0, row.tradeAmount), 0);
  const sellAmount = planRows.reduce((sum, row) => sum + Math.abs(Math.min(0, row.tradeAmount)), 0);
  const maxTargetWeightPercent = planRows.reduce((max, row) => Math.max(max, row.targetWeightPercent), 0);
  const concentrationLevel = getConcentrationLevel(maxTargetWeightPercent);

  return {
    currency,
    currentTotal,
    cashAmount: safeCashAmount,
    targetTotal,
    targetWeightTotal,
    unallocatedWeightPercent: Math.max(0, 100 - targetWeightTotal),
    overAllocatedWeightPercent: Math.max(0, targetWeightTotal - 100),
    buyAmount,
    sellAmount,
    netTradeAmount: buyAmount - sellAmount,
    maxTargetWeightPercent,
    concentrationLevel,
    concentrationMessage: getConcentrationMessage(concentrationLevel, maxTargetWeightPercent),
    rows: planRows
  };
}

function SummaryMetricCard({
  label,
  value,
  description,
  tone = "neutral"
}: {
  label: string;
  value: string;
  description: string;
  tone?: "neutral" | "positive" | "negative";
}) {
  const valueClass = tone === "positive" ? "text-teal-700" : tone === "negative" ? "text-red-700" : "text-ink";

  return (
    <div className="min-w-0 rounded-lg border border-line bg-white p-4 shadow-card">
      <p className="break-words text-xs font-bold text-muted">{label}</p>
      <p className={`mt-1 break-words text-lg font-black leading-6 tabular-nums sm:text-xl ${valueClass}`}>{value}</p>
      <p className="mt-1 break-words text-xs font-semibold leading-5 text-slate-500">{description}</p>
    </div>
  );
}

function AllocationList({ title, items, emptyText }: { title: string; items: AllocationItem[]; emptyText: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      {items.length > 0 ? (
        <div className="mt-4 grid gap-3">
          {items.map((item) => (
            <div key={item.key}>
              <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(96px,auto)] sm:items-start sm:gap-3">
                <div className="min-w-0">
                  <p className="break-words text-sm font-bold text-ink">{item.label}</p>
                  <p className="mt-0.5 break-words text-xs font-semibold text-slate-500">{item.detail}</p>
                </div>
                <div className="min-w-0 text-left sm:text-right">
                  <p className="break-words text-sm font-black tabular-nums text-ink">{formatPercentValue(item.percent)}</p>
                  <p className="mt-0.5 break-words text-xs font-semibold tabular-nums text-slate-500">
                    {formatCurrency(item.value, item.currency)}
                  </p>
                </div>
              </div>
              <div className="mt-2 h-2 rounded-full bg-slate-100">
                <div className="h-2 rounded-full bg-blue-500" style={{ width: `${Math.max(4, Math.min(100, item.percent))}%` }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
          {emptyText}
        </p>
      )}
    </div>
  );
}

function PortfolioSummaryPanel({
  rows,
  summaries,
  holdingAllocations,
  sectorAllocations,
  isRefreshing,
  onRefresh
}: {
  rows: PortfolioRow[];
  summaries: CurrencySummary[];
  holdingAllocations: AllocationItem[];
  sectorAllocations: AllocationItem[];
  isRefreshing: boolean;
  onRefresh: () => void;
}) {
  const pricedCount = rows.filter((row) => row.snapshotStatus === "loaded").length;
  const issueCount = rows.filter((row) => row.snapshotStatus === "error" || (row.snapshotStatus === "loaded" && !row.isComparable)).length;
  const usdSummary = summaries.find((summary) => summary.currency === "USD") ?? summaries[0];
  const krwSummary = summaries.find((summary) => summary.currency === "KRW") ?? summaries[1];

  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Portfolio Summary</p>
            <h2 className="mt-1 text-xl font-bold text-ink">포트폴리오 요약</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              현재가를 연결해 통화별 평가금액, 손익, 종목 비중, 섹터 비중을 계산합니다. 원화 환산 손익은 아래 환율 반영 패널에서 확인합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing || rows.length === 0}
            className="h-9 shrink-0 whitespace-nowrap rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isRefreshing ? "현재가 조회 중" : "현재가 새로고침"}
          </button>
        </div>
      </div>

      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <SummaryMetricCard
            label="등록 종목"
            value={`${rows.length}개`}
            description={`현재가 연결 ${pricedCount}/${rows.length}${issueCount > 0 ? ` · 확인 필요 ${issueCount}` : ""}`}
          />
          <SummaryMetricCard
            label="USD 평가금액"
            value={usdSummary.pricedCount > 0 ? formatCurrency(usdSummary.currentValue, "USD") : "데이터 없음"}
            description={`투입 ${formatCurrency(usdSummary.investedValue, "USD")} · 손익 ${formatSignedCurrency(
              usdSummary.gainLoss,
              "USD"
            )} (${formatPercentValue(usdSummary.gainLossPercent)})`}
            tone={usdSummary.gainLoss !== null && usdSummary.gainLoss > 0 ? "positive" : usdSummary.gainLoss !== null && usdSummary.gainLoss < 0 ? "negative" : "neutral"}
          />
          <SummaryMetricCard
            label="KRW 평가금액"
            value={krwSummary.pricedCount > 0 ? formatCurrency(krwSummary.currentValue, "KRW") : "데이터 없음"}
            description={`투입 ${formatCurrency(krwSummary.investedValue, "KRW")} · 손익 ${formatSignedCurrency(
              krwSummary.gainLoss,
              "KRW"
            )} (${formatPercentValue(krwSummary.gainLossPercent)})`}
            tone={krwSummary.gainLoss !== null && krwSummary.gainLoss > 0 ? "positive" : krwSummary.gainLoss !== null && krwSummary.gainLoss < 0 ? "negative" : "neutral"}
          />
          <SummaryMetricCard
            label="통화 노출"
            value={`USD ${usdSummary.positionCount}개 / KRW ${krwSummary.positionCount}개`}
            description="평가와 손익은 매수 통화와 현재가 통화가 같은 종목만 계산합니다."
          />
        </div>

        <div className="mt-5 grid gap-4 2xl:grid-cols-2">
          <AllocationList title="종목별 비중" items={holdingAllocations} emptyText="현재가가 연결된 보유 종목이 없습니다." />
          <AllocationList title="섹터별 비중" items={sectorAllocations} emptyText="섹터 정보를 계산할 수 있는 종목이 없습니다." />
        </div>
      </div>
    </section>
  );
}

function PortfolioHeatmapPanel({ rows }: { rows: PortfolioRow[] }) {
  const groups = useMemo(() => buildPortfolioHeatmapGroups(rows), [rows]);
  const currencies = currencyCodes
    .map((currency) => ({
      currency,
      groups: groups.filter((group) => group.currency === currency)
    }))
    .filter((item) => item.groups.length > 0);
  const tileCount = groups.reduce((sum, group) => sum + group.tiles.length, 0);
  const comparableCount = groups.reduce(
    (sum, group) => sum + group.tiles.filter((tile) => tile.gainLossPercent !== null).length,
    0
  );

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Portfolio Heatmap</p>
            <h2 className="mt-1 text-xl font-bold text-ink">포트폴리오 히트맵</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              박스 크기는 통화별 평가금액 비중, 색상은 보유 손익률입니다. USD와 KRW는 왜곡을 막기 위해 따로 표시합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600">
              {tileCount}개 표시
            </span>
            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-600">
              손익 연결 {comparableCount}/{tileCount}
            </span>
          </div>
        </div>
      </div>

      {currencies.length > 0 ? (
        <div className="grid gap-5 p-5">
          {currencies.map(({ currency, groups: currencyGroups }) => {
            const currencyTotal = currencyGroups.reduce((sum, group) => sum + group.value, 0);

            return (
              <div key={currency} className="rounded-lg border border-slate-200 bg-slate-950 p-4 text-white">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-normal text-slate-400">{currency} Heatmap</p>
                    <h3 className="mt-1 text-base font-black">{currency} 보유 비중</h3>
                  </div>
                  <p className="text-sm font-black tabular-nums text-slate-100">{formatCurrency(currencyTotal, currency)}</p>
                </div>

                <div className="mt-4 grid gap-3">
                  {currencyGroups.map((group) => (
                    <div key={group.key} className="rounded-md border border-white/10 bg-white/5 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-black uppercase tracking-normal text-slate-100">{group.sector}</p>
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
                            {group.tiles.length}개 종목 · {formatPercentValue(group.percent)}
                          </p>
                        </div>
                        <p className="shrink-0 text-xs font-bold tabular-nums text-slate-300">{formatCurrency(group.value, currency)}</p>
                      </div>

                      <div className="mt-3 flex min-h-36 flex-wrap gap-2">
                        {group.tiles.map((tile) => {
                          const tone = heatmapToneClass(tile.gainLossPercent);
                          const flexBasis = `${Math.max(86, Math.min(260, tile.weightPercent * 6.4))}px`;

                          return (
                            <div
                              key={tile.key}
                              className={`flex min-h-24 min-w-[86px] flex-col justify-between rounded-md border p-3 shadow-sm ${tone.tile}`}
                              style={{
                                flex: `${Math.max(1, tile.weightPercent)} 1 ${flexBasis}`
                              }}
                              title={`${tile.ticker} · ${tile.companyName}`}
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <p className="break-words text-lg font-black leading-5 tracking-normal">{tile.ticker}</p>
                                  {tile.isFundLike ? (
                                    <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${tone.badge}`}>ETF</span>
                                  ) : null}
                                </div>
                                <p className={`mt-1 line-clamp-2 text-[11px] font-semibold leading-4 ${tone.muted}`}>{tile.companyName}</p>
                              </div>
                              <div className="mt-3">
                                <p className="text-xl font-black tabular-nums leading-6">
                                  {tile.gainLossPercent === null ? "N/A" : formatPercentValue(tile.gainLossPercent)}
                                </p>
                                <div className={`mt-1 flex flex-wrap gap-x-2 gap-y-1 text-[11px] font-bold tabular-nums ${tone.muted}`}>
                                  <span>비중 {formatPercentValue(tile.weightPercent)}</span>
                                  <span>{formatCurrency(tile.value, tile.currency)}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-8 text-center">
          <p className="text-sm font-bold text-slate-700">히트맵을 만들 현재가 데이터가 없습니다.</p>
          <p className="mx-auto mt-2 max-w-sm text-xs font-semibold leading-6 text-slate-500">
            보유 종목을 등록하고 현재가가 연결되면 평가금액 비중과 손익률을 히트맵으로 보여줍니다.
          </p>
        </div>
      )}
    </section>
  );
}

function PortfolioAlertPanel({ rows }: { rows: PortfolioRow[] }) {
  const [settingsForm, setSettingsForm] = useState({
    maxPositionWeightPercent: String(defaultAlertSettings.maxPositionWeightPercent),
    lossAlertPercent: String(defaultAlertSettings.lossAlertPercent),
    riskScoreThreshold: String(defaultAlertSettings.riskScoreThreshold),
    riskSignalCountThreshold: String(defaultAlertSettings.riskSignalCountThreshold)
  });
  const settings = useMemo<PortfolioAlertSettings>(
    () => ({
      maxPositionWeightPercent: parsePositiveNumber(settingsForm.maxPositionWeightPercent) ?? defaultAlertSettings.maxPositionWeightPercent,
      lossAlertPercent: parsePositiveNumber(settingsForm.lossAlertPercent) ?? defaultAlertSettings.lossAlertPercent,
      riskScoreThreshold: parsePositiveNumber(settingsForm.riskScoreThreshold) ?? defaultAlertSettings.riskScoreThreshold,
      riskSignalCountThreshold: parsePositiveNumber(settingsForm.riskSignalCountThreshold) ?? defaultAlertSettings.riskSignalCountThreshold
    }),
    [settingsForm]
  );
  const alerts = useMemo(() => buildPortfolioAlerts(rows, settings), [rows, settings]);
  const highCount = alerts.filter((alert) => alert.severity === "high").length;
  const warningCount = alerts.filter((alert) => alert.severity === "warning").length;
  const infoCount = alerts.filter((alert) => alert.severity === "info").length;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Conditional Alerts</p>
            <h2 className="mt-1 text-xl font-bold text-ink">조건부 알림</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              현재 포트폴리오가 사용자가 정한 비중, 손실률, 위험도 기준을 넘는지 한 번에 확인합니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-bold text-red-800">높음 {highCount}</span>
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
              주의 {warningCount}
            </span>
            <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">확인 {infoCount}</span>
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="grid gap-1">
            <span className="text-xs font-bold text-slate-500">단일 종목 비중</span>
            <div className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
              <input
                value={settingsForm.maxPositionWeightPercent}
                onChange={(event) => setSettingsForm((current) => ({ ...current, maxPositionWeightPercent: event.target.value }))}
                inputMode="decimal"
                className="min-w-0 flex-1 bg-transparent text-right text-sm font-black tabular-nums text-ink outline-none"
              />
              <span className="ml-1 text-xs font-bold text-slate-500">%</span>
            </div>
          </label>
          <label className="grid gap-1">
            <span className="text-xs font-bold text-slate-500">손실률</span>
            <div className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
              <span className="mr-1 text-xs font-bold text-slate-500">-</span>
              <input
                value={settingsForm.lossAlertPercent}
                onChange={(event) => setSettingsForm((current) => ({ ...current, lossAlertPercent: event.target.value }))}
                inputMode="decimal"
                className="min-w-0 flex-1 bg-transparent text-right text-sm font-black tabular-nums text-ink outline-none"
              />
              <span className="ml-1 text-xs font-bold text-slate-500">%</span>
            </div>
          </label>
          <label className="grid gap-1">
            <span className="text-xs font-bold text-slate-500">위험도 점수</span>
            <div className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
              <input
                value={settingsForm.riskScoreThreshold}
                onChange={(event) => setSettingsForm((current) => ({ ...current, riskScoreThreshold: event.target.value }))}
                inputMode="decimal"
                className="min-w-0 flex-1 bg-transparent text-right text-sm font-black tabular-nums text-ink outline-none"
              />
              <span className="ml-1 text-xs font-bold text-slate-500">점</span>
            </div>
          </label>
          <label className="grid gap-1">
            <span className="text-xs font-bold text-slate-500">위험 신호 수</span>
            <div className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
              <input
                value={settingsForm.riskSignalCountThreshold}
                onChange={(event) => setSettingsForm((current) => ({ ...current, riskSignalCountThreshold: event.target.value }))}
                inputMode="numeric"
                className="min-w-0 flex-1 bg-transparent text-right text-sm font-black tabular-nums text-ink outline-none"
              />
              <span className="ml-1 text-xs font-bold text-slate-500">건</span>
            </div>
          </label>
        </div>

        {alerts.length > 0 ? (
          <div className="mt-4 grid gap-3">
            {alerts.slice(0, 12).map((alert) => (
              <article key={alert.id} className={`rounded-lg border px-4 py-3 ${alertSeverityClass[alert.severity]}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-white/80 bg-white/80 px-2 py-0.5 text-xs font-black text-slate-700">
                        {alert.ticker}
                      </span>
                      <span className="rounded-md border border-white/70 bg-white/60 px-2 py-0.5 text-xs font-bold">
                        {alertSeverityLabel[alert.severity]}
                      </span>
                      <span className="rounded-md border border-white/70 bg-white/60 px-2 py-0.5 text-xs font-bold">{alert.metric}</span>
                    </div>
                    <h3 className="mt-2 text-sm font-black text-ink">{alert.title}</h3>
                    <p className="mt-1 text-xs font-semibold leading-5 text-slate-700">{alert.description}</p>
                  </div>
                  <p className="rounded-md border border-white/80 bg-white/80 px-3 py-2 text-xs font-bold leading-5 text-slate-700 sm:max-w-xs">
                    {alert.action}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
            현재 기준에 걸린 알림이 없습니다.
          </p>
        )}
      </div>
    </section>
  );
}

function FxGainLossPanel({ rows }: { rows: PortfolioRow[] }) {
  const [usdKrwInput, setUsdKrwInput] = useState("");
  const [isFxRateLoading, setIsFxRateLoading] = useState(false);
  const [fxRateMessage, setFxRateMessage] = useState("현재 환율을 불러오거나 직접 입력해 주세요.");
  const usdKrwRate = parseNonNegativeNumber(usdKrwInput) || null;
  const fxSummary = useMemo(() => buildFxSummary(rows, usdKrwRate), [rows, usdKrwRate]);

  const refreshUsdKrwRate = useCallback(async (signal?: AbortSignal) => {
    setIsFxRateLoading(true);
    setFxRateMessage("현재 USD/KRW 환율을 불러오는 중입니다.");

    try {
      const response = await fetch("/api/exchange-rate/usd-krw", { signal });
      const data = await response.json();
      const rate = Number(data?.rate);

      if (!response.ok || !Number.isFinite(rate) || rate <= 0) {
        throw new Error(typeof data?.error === "string" ? data.error : "환율을 불러오지 못했습니다.");
      }

      setUsdKrwInput(String(Math.round(rate * 100) / 100));
      setFxRateMessage(`${data?.provider ?? "Yahoo Finance"} 기준 ${formatFxRate(rate)}원`);
    } catch (error) {
      if (signal?.aborted) return;
      setFxRateMessage(error instanceof Error ? error.message : "환율을 불러오지 못했습니다. 직접 입력할 수 있습니다.");
    } finally {
      if (!signal?.aborted) {
        setIsFxRateLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refreshUsdKrwRate(controller.signal);

    return () => controller.abort();
  }, [refreshUsdKrwRate]);

  const hasRows = rows.some((row) => row.snapshotStatus === "loaded" && row.currentValue !== null);

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">FX Adjusted P/L</p>
            <h2 className="mt-1 text-xl font-bold text-ink">환율 반영 손익</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              USD 보유 종목을 현재 USD/KRW 환율로 원화 환산하고, 평균 매수 환율이 있는 종목은 주가 손익과 환율 손익을 분리합니다.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(180px,1fr)_auto] lg:w-[430px]">
            <label className="grid gap-1">
              <span className="text-xs font-bold text-slate-500">현재 USD/KRW 환율</span>
              <div className="flex h-10 items-center rounded-md border border-slate-200 bg-white px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
                <input
                  value={usdKrwInput}
                  onChange={(event) => setUsdKrwInput(event.target.value)}
                  inputMode="decimal"
                  placeholder="예: 1380"
                  className="min-w-0 flex-1 bg-transparent text-right text-sm font-black tabular-nums text-ink outline-none"
                />
                <span className="ml-1 text-xs font-bold text-slate-500">원</span>
              </div>
            </label>
            <button
              type="button"
              onClick={() => refreshUsdKrwRate()}
              disabled={isFxRateLoading}
              className="mt-5 h-10 rounded-md border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 sm:mt-5"
            >
              {isFxRateLoading ? "조회 중" : "환율 새로고침"}
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs font-semibold leading-5 text-slate-500">{fxRateMessage}</p>
      </div>

      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryMetricCard
            label="원화 평가금액"
            value={fxSummary ? formatCurrency(fxSummary.totalCurrentValueKrw, "KRW") : "환율 필요"}
            description={
              fxSummary
                ? `KRW ${formatCurrency(fxSummary.krwCurrentValue, "KRW")} · USD 환산 ${formatCurrency(
                    fxSummary.usdCurrentValueKrw,
                    "KRW"
                  )}`
                : "현재 USD/KRW 환율을 입력하면 계산됩니다."
            }
          />
          <SummaryMetricCard
            label="주가 손익"
            value={fxSummary ? formatSignedCurrency(fxSummary.stockGainKrw, "KRW") : "환율 필요"}
            description="주가 변화만 반영한 원화 기준 손익입니다."
            tone={fxSummary && fxSummary.stockGainKrw > 0 ? "positive" : fxSummary && fxSummary.stockGainKrw < 0 ? "negative" : "neutral"}
          />
          <SummaryMetricCard
            label="환율 손익"
            value={fxSummary ? formatSignedCurrency(fxSummary.fxGainKrw, "KRW") : "환율 필요"}
            description="USD 보유 종목의 매수 환율과 현재 환율 차이입니다."
            tone={fxSummary && fxSummary.fxGainKrw > 0 ? "positive" : fxSummary && fxSummary.fxGainKrw < 0 ? "negative" : "neutral"}
          />
          <SummaryMetricCard
            label="총 손익"
            value={fxSummary ? formatSignedCurrency(fxSummary.totalGainKrw, "KRW") : "환율 필요"}
            description={
              fxSummary
                ? `분해 가능 ${fxSummary.gainEligibleCount}개 · 수익률 ${formatPercentValue(fxSummary.totalGainPercent)}`
                : "평균 매수 환율이 있는 USD 종목만 손익 분해에 포함됩니다."
            }
            tone={fxSummary && fxSummary.totalGainKrw > 0 ? "positive" : fxSummary && fxSummary.totalGainKrw < 0 ? "negative" : "neutral"}
          />
        </div>

        {fxSummary?.missingAverageFxCount ? (
          <p className="mt-4 rounded-md border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">
            USD 보유 종목 {fxSummary.missingAverageFxCount}개는 평균 매수 환율이 없어 원화 평가금액만 계산하고 손익 분해에서는 제외했습니다.
          </p>
        ) : null}

        {fxSummary && fxSummary.rows.length > 0 ? (
          <div className="mt-5 grid gap-3">
            {fxSummary.rows.map((item) => {
              const row = item.row;

              return (
                <article key={`${row.holding.id}-fx`} className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-black text-ink">{row.holding.ticker}</h3>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-600">
                          {row.currentCurrency}
                        </span>
                        {row.currentCurrency === "USD" && item.averageFxRate ? (
                          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-800">
                            매수환율 {formatFxRate(item.averageFxRate)}원
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold text-slate-500">
                        {row.snapshot?.companyName ?? "종목 정보 확인 중"}
                      </p>
                    </div>
                    {row.currentCurrency === "USD" && !item.averageFxRate ? (
                      <p className="rounded-md border border-amber-100 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800">
                        매수 환율 필요
                      </p>
                    ) : null}
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    <div>
                      <p className="text-xs font-bold text-muted">원화 평가금액</p>
                      <p className="mt-1 font-black tabular-nums text-ink">{formatCurrency(item.currentValueKrw, "KRW")}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-muted">원화 매입금액</p>
                      <p className="mt-1 font-black tabular-nums text-ink">
                        {item.investedValueKrw === null ? "매수 환율 필요" : formatCurrency(item.investedValueKrw, "KRW")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-muted">주가 손익</p>
                      <p className={`mt-1 font-black tabular-nums ${gainTextClass(item.stockGainKrw)}`}>
                        {item.stockGainKrw === null ? "계산 제외" : formatSignedCurrency(item.stockGainKrw, "KRW")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-muted">환율 손익</p>
                      <p className={`mt-1 font-black tabular-nums ${gainTextClass(item.fxGainKrw)}`}>
                        {item.fxGainKrw === null ? "계산 제외" : formatSignedCurrency(item.fxGainKrw, "KRW")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-muted">총 손익</p>
                      <p className={`mt-1 font-black tabular-nums ${gainTextClass(item.totalGainKrw)}`}>
                        {item.totalGainKrw === null ? "계산 제외" : formatSignedCurrency(item.totalGainKrw, "KRW")}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-500">
                        {formatPercentValue(item.totalGainPercent)}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-5 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
            {hasRows ? "현재 환율을 입력하면 원화 환산 손익을 계산합니다." : "현재가가 연결된 보유 종목이 없습니다."}
          </p>
        )}
      </div>
    </section>
  );
}

const riskLevelLabel: Record<ConcentrationLevel, string> = {
  none: "양호",
  watch: "관찰",
  warning: "주의",
  high: "높음"
};

const portfolioRiskLevelClass: Record<ConcentrationLevel, string> = {
  none: "border-teal-200 bg-teal-50 text-teal-800",
  watch: "border-amber-200 bg-amber-50 text-amber-800",
  warning: "border-orange-200 bg-orange-50 text-orange-800",
  high: "border-red-200 bg-red-50 text-red-800"
};

const formatCorrelationValue = (value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";
  return value.toFixed(2);
};

function PortfolioRiskPanel({ rows }: { rows: PortfolioRow[] }) {
  const availableCurrencies = useMemo(
    () => currencyCodes.filter((currency) => rows.some((row) => row.snapshotStatus === "loaded" && row.currentCurrency === currency && row.currentValue !== null)),
    [rows]
  );
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("USD");

  useEffect(() => {
    if (availableCurrencies.length > 0 && !availableCurrencies.includes(selectedCurrency)) {
      setSelectedCurrency(availableCurrencies[0]);
    }
  }, [availableCurrencies, selectedCurrency]);

  const profile = useMemo(() => buildPortfolioRiskProfile(rows, selectedCurrency), [rows, selectedCurrency]);
  const hasRows = profile.rows.length > 0;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Portfolio Risk Map</p>
            <h2 className="mt-1 text-xl font-bold text-ink">집중도·상관관계 리스크</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              단일 종목, 상위 3종목, 섹터 쏠림과 가격 히스토리 기반 상관관계를 통화별로 계산합니다.
            </p>
          </div>
          <label className="grid gap-1 sm:w-36">
            <span className="text-xs font-bold text-slate-500">기준 통화</span>
            <select
              value={selectedCurrency}
              onChange={(event) => setSelectedCurrency(isCurrencyCode(event.target.value) ? event.target.value : "USD")}
              disabled={availableCurrencies.length === 0}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold text-ink outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {currencyCodes.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryMetricCard
            label="리스크 점수"
            value={hasRows ? `${profile.riskScore}점` : "데이터 없음"}
            description={hasRows ? `${riskLevelLabel[profile.riskLevel]} 구간 · ${selectedCurrency} 평가금액 기준` : "현재가가 연결된 보유 종목이 필요합니다."}
            tone={profile.riskLevel === "high" || profile.riskLevel === "warning" ? "negative" : profile.riskLevel === "none" ? "positive" : "neutral"}
          />
          <SummaryMetricCard
            label="최대 종목 비중"
            value={profile.largestPosition ? formatPercentValue(profile.largestPosition.percent) : "데이터 없음"}
            description={profile.largestPosition ? `${profile.largestPosition.label} · ${profile.largestPosition.detail}` : "비중을 계산할 수 없습니다."}
            tone={(profile.largestPosition?.percent ?? 0) >= 30 ? "negative" : (profile.largestPosition?.percent ?? 0) < 20 && hasRows ? "positive" : "neutral"}
          />
          <SummaryMetricCard
            label="상위 3종목 비중"
            value={formatPercentValue(profile.topThreeWeightPercent)}
            description="상위 종목 몇 개가 포트폴리오를 대부분 차지하는지 봅니다."
            tone={(profile.topThreeWeightPercent ?? 0) >= 65 ? "negative" : (profile.topThreeWeightPercent ?? 0) < 50 && hasRows ? "positive" : "neutral"}
          />
          <SummaryMetricCard
            label="최대 섹터 비중"
            value={profile.largestSector ? formatPercentValue(profile.largestSector.percent) : "데이터 없음"}
            description={profile.largestSector ? `${profile.largestSector.label} · ${profile.largestSector.detail}` : "섹터 정보를 계산할 수 없습니다."}
            tone={(profile.largestSector?.percent ?? 0) >= 50 ? "negative" : (profile.largestSector?.percent ?? 0) < 35 && hasRows ? "positive" : "neutral"}
          />
          <SummaryMetricCard
            label="평균 상관관계"
            value={formatCorrelationValue(profile.averageCorrelation)}
            description={`가격 데이터 ${profile.priceHistoryCoverage.availableRows}/${profile.priceHistoryCoverage.totalRows}개 · 조합 ${profile.correlationPairCount}개`}
            tone={(profile.averageCorrelation ?? 0) >= 0.65 ? "negative" : profile.averageCorrelation !== null && profile.averageCorrelation < 0.45 ? "positive" : "neutral"}
          />
        </div>

        {!hasRows ? (
          <p className="mt-5 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
            현재가가 연결된 {selectedCurrency} 보유 종목이 없습니다.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-ink">리스크 신호</h3>
                  <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                    점수는 투자 판단이 아니라 포트폴리오가 한쪽으로 쏠렸는지 확인하는 경고판입니다.
                  </p>
                </div>
                <span className={`w-fit rounded-md border px-2.5 py-1 text-xs font-bold ${portfolioRiskLevelClass[profile.riskLevel]}`}>
                  {riskLevelLabel[profile.riskLevel]}
                </span>
              </div>
              <div className="mt-4 grid gap-3">
                {profile.signals.map((signal) => (
                  <article key={`${signal.title}-${signal.description}`} className={`rounded-md border px-3 py-3 ${portfolioRiskLevelClass[signal.level]}`}>
                    <p className="text-sm font-black text-ink">{signal.title}</p>
                    <p className="mt-1 text-xs font-semibold leading-5 text-slate-700">{signal.description}</p>
                  </article>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-ink">같이 움직이는 조합</h3>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                최근 월간 가격 데이터가 6개 이상 겹치는 종목끼리 계산합니다. 0.75 이상이면 동시 움직임이 강한 편입니다.
              </p>

              {profile.highCorrelationPairs.length > 0 ? (
                <div className="mt-4 grid gap-3">
                  {profile.highCorrelationPairs.map((pair) => (
                    <article key={`${pair.leftTicker}-${pair.rightTicker}`} className="rounded-md border border-red-100 bg-red-50/60 px-3 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-black text-ink">
                            {pair.leftTicker} / {pair.rightTicker}
                          </p>
                          <p className="mt-1 text-xs font-semibold text-slate-600">
                            합산 비중 {formatPercentValue(pair.combinedWeightPercent)} · 공통 기간 {pair.sharedPeriods}개
                          </p>
                        </div>
                        <p className="shrink-0 text-lg font-black tabular-nums text-red-700">{pair.correlation.toFixed(2)}</p>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
                  강한 상관관계 조합이 없거나 가격 히스토리가 부족합니다.
                </p>
              )}
            </div>
          </div>
        )}

        <p className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold leading-5 text-slate-500">
          USD와 KRW 평가금액은 환율 없이 합산하지 않습니다. 전체 원화 기준 집중도는 환율 반영 포트폴리오 계산이 서버 상태로 이동한 뒤 확장할 수 있습니다.
        </p>
      </div>
    </section>
  );
}

const rebalanceActionLabel: Record<RebalanceAction, string> = {
  buy: "추가 매수",
  sell: "일부 매도",
  hold: "유지"
};

const rebalanceActionClass: Record<RebalanceAction, string> = {
  buy: "border-teal-200 bg-teal-50 text-teal-800",
  sell: "border-red-200 bg-red-50 text-red-800",
  hold: "border-slate-200 bg-slate-50 text-slate-700"
};

const concentrationAlertClass: Record<ConcentrationLevel, string> = {
  none: "border-slate-200 bg-slate-50 text-slate-600",
  watch: "border-amber-200 bg-amber-50 text-amber-800",
  warning: "border-orange-200 bg-orange-50 text-orange-800",
  high: "border-red-200 bg-red-50 text-red-800"
};

function RebalanceSimulatorPanel({ rows }: { rows: PortfolioRow[] }) {
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("USD");
  const [cashInput, setCashInput] = useState("");
  const [targetWeights, setTargetWeights] = useState<Record<string, string>>({});
  const availableRows = useMemo(
    () => rows.filter((row) => row.snapshotStatus === "loaded" && row.currentValue !== null),
    [rows]
  );
  const availableCurrencies = useMemo(
    () => currencyCodes.filter((currency) => availableRows.some((row) => row.currentCurrency === currency)),
    [availableRows]
  );
  const rowsForCurrency = useMemo(
    () => availableRows.filter((row) => row.currentCurrency === selectedCurrency),
    [availableRows, selectedCurrency]
  );
  const targetEntries = useMemo(
    () =>
      rowsForCurrency.map((row) => ({
        holdingId: row.holding.id,
        targetWeightPercent: parseNonNegativeNumber(targetWeights[row.holding.id] ?? "")
      })),
    [rowsForCurrency, targetWeights]
  );
  const plan = useMemo(
    () => buildRebalancePlan(rows, selectedCurrency, targetEntries, parseNonNegativeNumber(cashInput)),
    [cashInput, rows, selectedCurrency, targetEntries]
  );

  useEffect(() => {
    if (availableCurrencies.length > 0 && !availableCurrencies.includes(selectedCurrency)) {
      setSelectedCurrency(availableCurrencies[0]);
    }
  }, [availableCurrencies, selectedCurrency]);

  useEffect(() => {
    setTargetWeights((current) => {
      let hasChange = false;
      const next = { ...current };

      rowsForCurrency.forEach((row) => {
        if (!(row.holding.id in next)) {
          next[row.holding.id] = formatWeightInput(row.weightPercent);
          hasChange = true;
        }
      });

      return hasChange ? next : current;
    });
  }, [rowsForCurrency]);

  const applyCurrentWeights = () => {
    setTargetWeights((current) => {
      const next = { ...current };
      rowsForCurrency.forEach((row) => {
        next[row.holding.id] = formatWeightInput(row.weightPercent);
      });
      return next;
    });
  };

  const applyEqualWeights = () => {
    if (rowsForCurrency.length === 0) return;
    const equalWeight = 100 / rowsForCurrency.length;
    setTargetWeights((current) => {
      const next = { ...current };
      rowsForCurrency.forEach((row) => {
        next[row.holding.id] = formatWeightInput(equalWeight);
      });
      return next;
    });
  };

  const targetWeightTone = plan.overAllocatedWeightPercent > 0 ? "negative" : plan.unallocatedWeightPercent > 0 ? "neutral" : "positive";
  const targetWeightDescription =
    plan.overAllocatedWeightPercent > 0
      ? `${formatPercentValue(plan.overAllocatedWeightPercent)} 초과입니다. 목표 비중 합계를 100% 이하로 낮춰야 합니다.`
      : plan.unallocatedWeightPercent > 0
        ? `${formatPercentValue(plan.unallocatedWeightPercent)}는 현금 또는 미배정 비중으로 남습니다.`
        : "목표 비중 합계가 100%입니다.";

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Rebalancing Simulator</p>
            <h2 className="mt-1 text-xl font-bold text-ink">포트폴리오 리밸런싱 시뮬레이터</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              목표 비중을 입력하면 현재 평가금액 기준으로 매수·매도 금액과 리밸런싱 후 예상 비중을 계산합니다.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-[120px_minmax(180px,1fr)] xl:w-[420px]">
            <label className="grid gap-1">
              <span className="text-xs font-bold text-slate-500">기준 통화</span>
              <select
                value={selectedCurrency}
                onChange={(event) =>
                  setSelectedCurrency(isCurrencyCode(event.target.value) ? event.target.value : "USD")
                }
                className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold text-ink outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              >
                {currencyCodes.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="text-xs font-bold text-slate-500">신규 현금 투입액</span>
              <input
                value={cashInput}
                onChange={(event) => setCashInput(event.target.value)}
                inputMode="decimal"
                placeholder={selectedCurrency === "KRW" ? "예: 1000000" : "예: 1000"}
                className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold tabular-nums text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-semibold leading-5 text-slate-500">
            세금, 수수료, 환율 변환은 반영하지 않는 단순 계산입니다. USD와 KRW는 각각 따로 시뮬레이션합니다.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={applyCurrentWeights}
              disabled={rowsForCurrency.length === 0}
              className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              현재 비중 적용
            </button>
            <button
              type="button"
              onClick={applyEqualWeights}
              disabled={rowsForCurrency.length === 0}
              className="h-9 rounded-md border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              동일 비중
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryMetricCard
            label="현재 평가금액"
            value={plan.currentTotal > 0 ? formatCurrency(plan.currentTotal, selectedCurrency) : "데이터 없음"}
            description={`${selectedCurrency} 현재가가 연결된 보유 종목 ${plan.rows.length}개 기준입니다.`}
          />
          <SummaryMetricCard
            label="리밸런싱 기준 금액"
            value={plan.targetTotal > 0 ? formatCurrency(plan.targetTotal, selectedCurrency) : "데이터 없음"}
            description={`현재 평가금액에 신규 현금 ${formatCurrency(plan.cashAmount, selectedCurrency)}를 더했습니다.`}
          />
          <SummaryMetricCard
            label="목표 비중 합계"
            value={formatPercentValue(plan.targetWeightTotal)}
            description={targetWeightDescription}
            tone={targetWeightTone}
          />
          <SummaryMetricCard
            label="필요 거래"
            value={`${plan.rows.filter((row) => row.action !== "hold").length}개 조정`}
            description={`매수 ${formatCurrency(plan.buyAmount, selectedCurrency)} · 매도 ${formatCurrency(
              plan.sellAmount,
              selectedCurrency
            )}`}
          />
        </div>

        {plan.concentrationMessage ? (
          <p className={`mt-4 rounded-md border px-3 py-2 text-xs font-bold leading-5 ${concentrationAlertClass[plan.concentrationLevel]}`}>
            {plan.concentrationMessage}
          </p>
        ) : null}

        {plan.overAllocatedWeightPercent > 0 ? (
          <p className="mt-3 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs font-bold leading-5 text-red-800">
            목표 비중 합계가 100%를 초과하면 실제 거래 금액이 보유 자산과 신규 현금보다 커질 수 있습니다.
          </p>
        ) : null}

        {plan.rows.length > 0 ? (
          <div className="mt-5 grid gap-3">
            {plan.rows.map((planRow) => {
              const { row } = planRow;
              const targetRiskLevel = getConcentrationLevel(planRow.targetWeightPercent);
              const tradeTextClass =
                planRow.action === "buy" ? "text-teal-700" : planRow.action === "sell" ? "text-red-700" : "text-slate-700";

              return (
                <article key={`${row.holding.id}-rebalance`} className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-black text-ink">{row.holding.ticker}</h3>
                        <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${rebalanceActionClass[planRow.action]}`}>
                          {rebalanceActionLabel[planRow.action]}
                        </span>
                        {targetRiskLevel !== "none" ? (
                          <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${concentrationAlertClass[targetRiskLevel]}`}>
                            집중도 {formatPercentValue(planRow.targetWeightPercent)}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold text-slate-500">
                        {row.snapshot?.companyName ?? "종목 정보 확인 중"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
                    <div>
                      <p className="text-xs font-bold text-muted">현재 금액</p>
                      <p className="mt-1 font-black tabular-nums text-ink">
                        {formatCurrency(planRow.currentAmount, selectedCurrency)}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-500">
                        현재 {formatPercentValue(planRow.currentWeightPercent)}
                      </p>
                    </div>
                    <label className="grid min-w-0 gap-1">
                      <span className="text-xs font-bold text-muted">목표 비중</span>
                      <div className="flex h-10 items-center rounded-md border border-slate-200 bg-slate-50 px-2 focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-100">
                        <input
                          value={targetWeights[row.holding.id] ?? ""}
                          onChange={(event) =>
                            setTargetWeights((current) => ({ ...current, [row.holding.id]: event.target.value }))
                          }
                          inputMode="decimal"
                          className="min-w-0 flex-1 bg-transparent text-right text-sm font-black tabular-nums text-ink outline-none"
                        />
                        <span className="ml-1 text-xs font-bold text-slate-500">%</span>
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-slate-500">
                        입력 {formatPercentValue(planRow.targetWeightPercent)}
                      </span>
                    </label>
                    <div>
                      <p className="text-xs font-bold text-muted">목표 금액</p>
                      <p className="mt-1 font-black tabular-nums text-ink">
                        {formatCurrency(planRow.targetAmount, selectedCurrency)}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-500">
                        리밸런싱 기준
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-muted">거래 금액</p>
                      <p className={`mt-1 font-black tabular-nums ${tradeTextClass}`}>
                        {formatSignedCurrency(planRow.tradeAmount, selectedCurrency)}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500">{rebalanceActionLabel[planRow.action]}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-muted">예상 비중</p>
                      <p className="mt-1 font-black tabular-nums text-ink">
                        {formatPercentValue(planRow.estimatedWeightPercent)}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500">리밸런싱 후</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-muted">보유 수량</p>
                      <p className="mt-1 font-black tabular-nums text-ink">{numberFormatter.format(row.holding.quantity)}</p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500">주문 수량은 직접 계산 필요</p>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2">
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                        <span>현재 비중</span>
                        <span>{formatPercentValue(planRow.currentWeightPercent)}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100">
                        <div
                          className="h-2 rounded-full bg-slate-400"
                          style={{ width: `${Math.min(100, Math.max(0, planRow.currentWeightPercent))}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                        <span>목표 비중</span>
                        <span>{formatPercentValue(planRow.targetWeightPercent)}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100">
                        <div
                          className={`h-2 rounded-full ${
                            targetRiskLevel === "high"
                              ? "bg-red-500"
                              : targetRiskLevel === "warning"
                                ? "bg-orange-500"
                                : targetRiskLevel === "watch"
                                  ? "bg-amber-500"
                                  : "bg-blue-500"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, planRow.targetWeightPercent))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-5 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
            현재가가 연결된 {selectedCurrency} 보유 종목이 없습니다.
          </p>
        )}
      </div>
    </section>
  );
}

function PortfolioDiagnosisPanel({ rows, riskWatchItems }: { rows: PortfolioRow[]; riskWatchItems: RiskWatchItem[] }) {
  const loadedRows = rows.filter((row) => row.snapshotStatus === "loaded" && row.snapshot);
  const fundRows = loadedRows.filter((row) => row.snapshot && !row.snapshot.isScoringApplicable);
  const diagnosedRows = loadedRows.filter((row) => row.snapshot?.isScoringApplicable);
  const highRiskRows = diagnosedRows.filter(
    (row) =>
      row.snapshot?.rating === "고위험" ||
      row.snapshot?.rating === "매력 낮음" ||
      (row.snapshot?.riskScore ?? 0) >= 60 ||
      (row.snapshot?.riskSignalCount ?? 0) >= 3
  );
  const totalRiskSignals = diagnosedRows.reduce((sum, row) => sum + (row.snapshot?.riskSignalCount ?? 0), 0);

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Health Diagnosis</p>
          <h2 className="mt-1 text-xl font-bold text-ink">보유 종목 건강진단 연결</h2>
          <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
            기존 종목 건강진단의 판정, 위험도, 위험 신호를 포트폴리오 관점에서 다시 정렬합니다.
          </p>
        </div>
      </div>

      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryMetricCard
            label="진단 연결"
            value={`${diagnosedRows.length}/${rows.length}`}
            description={
              fundRows.length > 0
                ? `기업 진단 연결 수입니다. ETF/펀드 ${fundRows.length}개는 제외했습니다.`
                : "현재가와 진단 점수를 함께 불러온 보유 종목 수입니다."
            }
          />
          <SummaryMetricCard
            label="주의 종목"
            value={`${highRiskRows.length}개`}
            description="고위험, 매력 낮음, 위험도 60점 이상, 위험 신호 3건 이상인 종목입니다."
            tone={highRiskRows.length > 0 ? "negative" : "positive"}
          />
          <SummaryMetricCard
            label="위험 신호 합계"
            value={`${totalRiskSignals}건`}
            description="보유 종목 건강진단에서 감지된 위험 신호 수입니다."
            tone={totalRiskSignals > 0 ? "negative" : "neutral"}
          />
        </div>

        <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-ink">위험도 높은 보유 종목 TOP 3</h3>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                위험도 점수, 위험 신호 수, 포트폴리오 비중을 함께 보고 우선 확인 대상을 정합니다.
              </p>
            </div>
          </div>

          {riskWatchItems.length > 0 ? (
            <div className="mt-4 grid gap-3">
              {riskWatchItems.map(({ row }, index) => {
                const snapshot = row.snapshot;
                if (!snapshot) return null;

                return (
                  <article
                    key={`${row.holding.id}-risk-watch`}
                    className={`rounded-md border p-4 ${
                      index === 0 && (snapshot.riskScore >= 60 || snapshot.riskSignalCount >= 3)
                        ? "border-red-200 bg-red-50/50"
                        : "border-slate-200 bg-slate-50/60"
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-black text-slate-700">
                            #{index + 1}
                          </span>
                          <h4 className="text-base font-black text-ink">{row.holding.ticker}</h4>
                          <RatingBadge rating={snapshot.rating} />
                        </div>
                        <p className="mt-1 truncate text-xs font-semibold text-slate-500">{snapshot.companyName}</p>
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-right text-xs">
                        <div>
                          <p className="font-bold text-slate-500">위험도</p>
                          <p className="mt-1 text-lg font-black tabular-nums text-red-700">{snapshot.riskScore}</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-500">매력도</p>
                          <p className="mt-1 text-lg font-black tabular-nums text-teal-700">{snapshot.attractivenessScore}</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-500">비중</p>
                          <p className="mt-1 text-lg font-black tabular-nums text-ink">{formatPercentValue(row.weightPercent)}</p>
                        </div>
                      </div>
                    </div>

                    {snapshot.riskSignals.length > 0 ? (
                      <ul className="mt-3 grid gap-2">
                        {snapshot.riskSignals.slice(0, 2).map((signal, signalIndex) => (
                          <li
                            key={`${row.holding.id}-risk-${signalIndex}`}
                            className="rounded-md border border-white/80 bg-white px-3 py-2 text-xs font-semibold leading-5 text-slate-700"
                          >
                            {signal}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 rounded-md border border-white/80 bg-white px-3 py-2 text-xs font-semibold leading-5 text-slate-600">
                        현재 규칙 기준으로 별도 위험 신호는 많지 않습니다.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
              {fundRows.length > 0
                ? "기업 진단 대상 보유 종목이 없습니다. ETF/펀드는 평가금액과 비중 계산에만 반영됩니다."
                : "진단 점수가 연결된 보유 종목이 없습니다."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function PortfolioMonitoringPanel({
  rows,
  monitoringItems
}: {
  rows: PortfolioRow[];
  monitoringItems: PortfolioMonitoringItem[];
}) {
  const fundRows = rows.filter((row) => row.snapshot && !row.snapshot.isScoringApplicable);
  const checklistConnectedRows = rows.filter((row) => row.snapshot?.isScoringApplicable && (row.snapshot.monitoringItems.length ?? 0) > 0);
  const highPriorityCount = monitoringItems.filter((entry) => entry.item.priority === "높음").length;
  const monitoredTickerCount = new Set(monitoringItems.map((entry) => entry.row.holding.ticker)).size;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Monitoring Checklist</p>
          <h2 className="mt-1 text-xl font-bold text-ink">포트폴리오 확인 체크리스트</h2>
          <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
            각 보유 종목의 “다음에 확인할 지표”를 모아 우선순위가 높은 항목부터 보여줍니다.
          </p>
        </div>
      </div>

      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryMetricCard
            label="체크리스트 연결"
            value={`${checklistConnectedRows.length}/${rows.length}`}
            description={
              fundRows.length > 0
                ? `기업 체크리스트 연결 수입니다. ETF/펀드 ${fundRows.length}개는 제외했습니다.`
                : "모니터링 조건을 계산할 수 있는 보유 종목 수입니다."
            }
          />
          <SummaryMetricCard
            label="높은 우선순위"
            value={`${highPriorityCount}개`}
            description="가장 먼저 확인해야 하는 지표 조건입니다."
            tone={highPriorityCount > 0 ? "negative" : "positive"}
          />
          <SummaryMetricCard
            label="확인 대상 종목"
            value={`${monitoredTickerCount}개`}
            description="체크리스트 상위 항목에 포함된 보유 종목 수입니다."
          />
        </div>

        {monitoringItems.length > 0 ? (
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {monitoringItems.map(({ row, item }) => (
              <article key={`${row.holding.id}-${item.category}-${item.label}`} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-black text-ink">{row.holding.ticker}</h3>
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-600">
                        {item.category}
                      </span>
                      <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${monitoringPriorityClass[item.priority]}`}>
                        우선순위 {item.priority}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-slate-500">
                      {row.snapshot?.companyName ?? "종목 정보 확인 중"}
                    </p>
                  </div>
                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-xs font-bold text-slate-500">확인 타이밍</p>
                    <p className="mt-1 text-xs font-black text-slate-700">{item.nextCheck}</p>
                  </div>
                </div>

                <div className="mt-4 rounded-md border border-slate-100 bg-slate-50/70 px-3 py-3">
                  <p className="text-sm font-black text-ink">{item.label}</p>
                  <p className="mt-1 text-xs font-bold uppercase tracking-normal text-slate-500">현재 값</p>
                  <p className="mt-0.5 text-sm font-black tabular-nums text-ink">{item.current}</p>
                  <p className="mt-3 text-xs font-bold uppercase tracking-normal text-slate-500">다시 볼 조건</p>
                  <p className="mt-1 text-xs font-semibold leading-5 text-slate-700">{item.condition}</p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
            {fundRows.length > 0
              ? "기업 체크리스트 대상 보유 종목이 없습니다. ETF/펀드는 체크리스트에서 제외됩니다."
              : "체크리스트를 계산할 수 있는 보유 종목이 없습니다."}
          </p>
        )}
      </div>
    </section>
  );
}

export function PortfolioHoldingsManager() {
  const [portfolioWorkspace, setPortfolioWorkspace] = useState<PortfolioWorkspace>(() =>
    parseStoredPortfolioWorkspace(null, null)
  );
  const [snapshots, setSnapshots] = useState<SnapshotMap>({});
  const [form, setForm] = useState<HoldingFormState>(emptyForm);
  const [portfolioNameInput, setPortfolioNameInput] = useState("기본 포트폴리오");
  const [newPortfolioName, setNewPortfolioName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [csvNotice, setCsvNotice] = useState<CsvNotice>(null);
  const [tossImportNotice, setTossImportNotice] = useState<CsvNotice>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isImportingTossHoldings, setIsImportingTossHoldings] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const activePortfolio = useMemo(() => getActivePortfolio(portfolioWorkspace), [portfolioWorkspace]);
  const holdings = useMemo(() => activePortfolio?.holdings ?? [], [activePortfolio]);

  useEffect(() => {
    setPortfolioWorkspace(parseStoredPortfolioWorkspace(localStorage.getItem(WORKSPACE_STORAGE_KEY), localStorage.getItem(STORAGE_KEY)));
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (!activePortfolio) return;
    setPortfolioNameInput(activePortfolio.name);
  }, [activePortfolio]);

  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(portfolioWorkspace));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings));
  }, [portfolioWorkspace, holdings, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;

    const tickers = Array.from(new Set(holdings.map((holding) => normalizeTicker(holding.ticker)).filter(Boolean)));

    if (tickers.length === 0) {
      setSnapshots({});
      setIsRefreshing(false);
      return;
    }

    const controller = new AbortController();
    let isActive = true;

    setIsRefreshing(true);

    Promise.all(
      tickers.map(async (ticker) => {
        try {
          const snapshot = await fetchStockSnapshot(ticker, controller.signal);
          return [ticker, snapshot] as const;
        } catch (fetchError) {
          if (controller.signal.aborted) return null;

          return [
            ticker,
            {
              status: "error",
              message: fetchError instanceof Error ? fetchError.message : "종목 데이터를 불러오지 못했습니다."
            } satisfies SnapshotEntry
          ] as const;
        }
      })
    )
      .then((entries) => {
        if (!isActive) return;
        const nextSnapshots: SnapshotMap = {};

        entries.forEach((entry) => {
          if (!entry) return;
          const [ticker, snapshot] = entry;
          nextSnapshots[ticker] = snapshot;
        });

        setSnapshots(nextSnapshots);
      })
      .finally(() => {
        if (isActive) {
          setIsRefreshing(false);
        }
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [holdings, isLoaded, refreshVersion]);

  const portfolioRows = useMemo(() => buildPortfolioRows(holdings, snapshots), [holdings, snapshots]);
  const currencySummaries = useMemo(() => buildCurrencySummaries(portfolioRows), [portfolioRows]);
  const holdingAllocations = useMemo(() => buildHoldingAllocations(portfolioRows), [portfolioRows]);
  const sectorAllocations = useMemo(() => buildSectorAllocations(portfolioRows), [portfolioRows]);
  const riskWatchItems = useMemo(() => buildRiskWatchItems(portfolioRows), [portfolioRows]);
  const portfolioMonitoringItems = useMemo(() => buildPortfolioMonitoringItems(portfolioRows), [portfolioRows]);
  const heldTickerSet = useMemo(() => new Set(holdings.map((holding) => normalizeTicker(holding.ticker))), [holdings]);

  const editingHolding = editingId ? holdings.find((holding) => holding.id === editingId) : null;

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError(null);
  };

  const switchPortfolio = (portfolioId: string) => {
    if (!portfolioWorkspace.portfolios.some((portfolio) => portfolio.id === portfolioId)) return;
    setPortfolioWorkspace((current) => ({
      ...current,
      activePortfolioId: portfolioId
    }));
    resetForm();
    setCsvNotice(null);
    setTossImportNotice(null);
    setPortfolioError(null);
  };

  const createPortfolio = () => {
    const name = normalizePortfolioName(newPortfolioName) || `포트폴리오 ${portfolioWorkspace.portfolios.length + 1}`;
    const portfolio = createPortfolioProfile(name);

    setPortfolioWorkspace((current) => ({
      activePortfolioId: portfolio.id,
      portfolios: [...current.portfolios, portfolio]
    }));
    setNewPortfolioName("");
    setPortfolioError(null);
    setCsvNotice(null);
    setTossImportNotice(null);
    resetForm();
  };

  const renameActivePortfolio = () => {
    const name = normalizePortfolioName(portfolioNameInput);

    if (!name) {
      setPortfolioError("포트폴리오 이름을 입력해 주세요.");
      return;
    }

    const now = new Date().toISOString();
    setPortfolioWorkspace((current) => ({
      ...current,
      portfolios: current.portfolios.map((portfolio) =>
        portfolio.id === current.activePortfolioId
          ? {
              ...portfolio,
              name,
              updatedAt: now
            }
          : portfolio
      )
    }));
    setPortfolioError(null);
  };

  const removeActivePortfolio = () => {
    const active = activePortfolio;
    if (!active || portfolioWorkspace.portfolios.length <= 1) {
      setPortfolioError("최소 1개의 포트폴리오는 필요합니다.");
      return;
    }
    if (!window.confirm(`${active.name} 포트폴리오를 삭제할까요? 등록된 보유 종목도 함께 제거됩니다.`)) {
      return;
    }

    setPortfolioWorkspace((current) => {
      const nextPortfolios = current.portfolios.filter((portfolio) => portfolio.id !== active.id);
      const nextActivePortfolio = nextPortfolios[0];

      return {
        activePortfolioId: nextActivePortfolio.id,
        portfolios: nextPortfolios
      };
    });
    setPortfolioError(null);
    setCsvNotice(null);
    setTossImportNotice(null);
    resetForm();
  };

  const submitHolding = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const ticker = normalizeTicker(form.ticker);
    const quantity = parsePositiveNumber(form.quantity);
    const averageBuyPrice = parsePositiveNumber(form.averageBuyPrice);
    const averageFxRate = form.currency === "USD" ? parseOptionalPositiveNumber(form.averageFxRate) : null;

    if (!ticker) {
      setError("종목 코드를 입력해 주세요.");
      return;
    }
    if (!quantity) {
      setError("보유 수량은 0보다 큰 숫자로 입력해 주세요.");
      return;
    }
    if (!averageBuyPrice) {
      setError("평균 매수가는 0보다 큰 숫자로 입력해 주세요.");
      return;
    }
    if (form.currency === "USD" && form.averageFxRate.trim() && !averageFxRate) {
      setError("평균 매수 환율은 0보다 큰 숫자로 입력해 주세요.");
      return;
    }

    const now = new Date().toISOString();
    const holdingPayload = {
      ticker,
      quantity,
      averageBuyPrice,
      currency: form.currency,
      averageFxRate,
      memo: form.memo.trim(),
      updatedAt: now
    };

    if (editingId && editingHolding) {
      setPortfolioWorkspace((current) =>
        updateActivePortfolioHoldings(current, (activeHoldings) =>
          activeHoldings.map((holding) =>
            holding.id === editingId
              ? {
                  ...holding,
                  ...holdingPayload
                }
              : holding
          )
        )
      );
    } else {
      setPortfolioWorkspace((current) =>
        updateActivePortfolioHoldings(current, (activeHoldings) => [
          {
            id: createHoldingId(),
            createdAt: now,
            ...holdingPayload
          },
          ...activeHoldings
        ])
      );
    }

    resetForm();
  };

  const editHolding = (holding: PortfolioHolding) => {
    setForm({
      ticker: holding.ticker,
      quantity: String(holding.quantity),
      averageBuyPrice: String(holding.averageBuyPrice),
      currency: holding.currency,
      averageFxRate: holding.averageFxRate ? String(holding.averageFxRate) : "",
      memo: holding.memo
    });
    setEditingId(holding.id);
    setError(null);
    document.getElementById("portfolio-holding-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const removeHolding = (holdingId: string) => {
    setPortfolioWorkspace((current) =>
      updateActivePortfolioHoldings(current, (activeHoldings) => activeHoldings.filter((holding) => holding.id !== holdingId))
    );
    if (editingId === holdingId) {
      resetForm();
    }
  };

  const exportHoldingsCsv = () => {
    if (holdings.length === 0) {
      setCsvNotice({
        tone: "warning",
        message: "내보낼 보유 종목이 없습니다."
      });
      return;
    }

    const csvText = exportPortfolioHoldingsToCsv(holdings);
    const blob = new Blob(["\uFEFF", csvText], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateLabel = new Date().toISOString().slice(0, 10);

    link.href = url;
    link.download = `portfolio-holdings-${dateLabel}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setCsvNotice({
      tone: "success",
      message: `${holdings.length}개 보유 종목을 CSV로 내보냈습니다.`
    });
  };

  const importHoldingsCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    try {
      const csvText = await file.text();
      const result = parsePortfolioHoldingsCsv(csvText);

      if (result.holdings.length === 0) {
        setCsvNotice({
          tone: "error",
          message: "CSV에서 추가할 수 있는 보유 종목을 찾지 못했습니다.",
          details: result.errors
        });
        return;
      }

      setPortfolioWorkspace((current) => updateActivePortfolioHoldings(current, (activeHoldings) => [...result.holdings, ...activeHoldings]));
      setCsvNotice({
        tone: result.skippedRows > 0 ? "warning" : "success",
        message:
          result.skippedRows > 0
            ? `${result.holdings.length}개를 추가했고 ${result.skippedRows}개 행은 제외했습니다.`
            : `${result.holdings.length}개 보유 종목을 추가했습니다.`,
        details: result.errors
      });
    } catch (importError) {
      setCsvNotice({
        tone: "error",
        message: importError instanceof Error ? importError.message : "CSV 파일을 읽지 못했습니다."
      });
    }
  };

  const importTossInvestHoldings = async () => {
    if (isImportingTossHoldings) return;

    setIsImportingTossHoldings(true);
    setTossImportNotice(null);

    try {
      const response = await fetch("/api/toss-invest/holdings");
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error ?? "토스증권 보유 종목을 불러오지 못했습니다.");
      }

      const rawHoldings: unknown[] = Array.isArray(data?.holdings) ? data.holdings : [];
      const now = new Date().toISOString();
      const importedHoldings = rawHoldings
        .map((item): PortfolioHolding | null => {
          if (!item || typeof item !== "object") return null;
          const source = item as Partial<TossInvestImportHolding>;
          const ticker = typeof source.ticker === "string" ? normalizeTicker(source.ticker) : "";
          const quantity = Number(source.quantity);
          const averageBuyPrice = Number(source.averageBuyPrice);
          const currency = isCurrencyCode(source.currency) ? source.currency : null;

          if (!ticker || !currency || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(averageBuyPrice) || averageBuyPrice <= 0) {
            return null;
          }

          return {
            id: createHoldingId(),
            ticker,
            quantity,
            averageBuyPrice,
            currency,
            averageFxRate: null,
            memo: typeof source.name === "string" && source.name.trim() ? source.name.trim() : "",
            createdAt: now,
            updatedAt: now
          };
        })
        .filter((item): item is PortfolioHolding => item !== null);

      if (importedHoldings.length === 0) {
        setTossImportNotice({
          tone: "warning",
          message: "토스증권 계좌에서 가져올 수 있는 보유 종목이 없습니다."
        });
        return;
      }

      const mergeResult = mergePortfolioHoldings(holdings, importedHoldings);

      setPortfolioWorkspace((current) => updateActivePortfolioHoldings(current, () => mergeResult.holdings));
      setRefreshVersion((current) => current + 1);
      setTossImportNotice({
        tone: data?.skippedCount > 0 ? "warning" : "success",
        message: `${mergeResult.addedCount}개 추가, ${mergeResult.updatedCount}개 갱신했습니다. 아래 보유 종목에서 바로 진단 보기로 이동할 수 있습니다.`,
        details: data?.skippedCount > 0 ? [`${data.skippedCount}개 항목은 수량 또는 평균 매수가가 없어 제외했습니다.`] : undefined
      });
    } catch (importError) {
      setTossImportNotice({
        tone: "error",
        message: importError instanceof Error ? importError.message : "토스증권 보유 종목을 불러오지 못했습니다."
      });
    } finally {
      setIsImportingTossHoldings(false);
    }
  };

  const refreshSnapshots = () => {
    setRefreshVersion((current) => current + 1);
  };

  return (
    <section className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(320px,0.9fr)_minmax(0,1.1fr)]">
        <div className="min-w-0 space-y-5">
          <section className="min-w-0 rounded-lg border border-line bg-white p-5 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-normal text-muted">Portfolio</p>
                <h2 className="mt-1 text-xl font-bold text-ink">포트폴리오 선택</h2>
                <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
                  장기 투자, 단기 투자, 가족 계좌처럼 목적별로 보유 종목을 나눠 관리합니다.
                </p>
              </div>
              <span className="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                {portfolioWorkspace.portfolios.length}개 관리
              </span>
            </div>

            <div className="mt-5 grid gap-4">
              <label className="grid gap-2">
                <span className="text-sm font-bold text-slate-700">현재 포트폴리오</span>
                <select
                  value={activePortfolio?.id ?? ""}
                  onChange={(event) => switchPortfolio(event.target.value)}
                  className="h-11 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-ink outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                >
                  {portfolioWorkspace.portfolios.map((portfolio) => (
                    <option key={portfolio.id} value={portfolio.id}>
                      {portfolio.name} ({portfolio.holdings.length})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <input
                  value={portfolioNameInput}
                  onChange={(event) => setPortfolioNameInput(event.target.value)}
                  placeholder="포트폴리오 이름"
                  className="col-span-2 h-10 min-w-0 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100 sm:col-span-1"
                />
                <button
                  type="button"
                  onClick={renameActivePortfolio}
                  className="h-10 rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  이름 저장
                </button>
                <button
                  type="button"
                  onClick={removeActivePortfolio}
                  disabled={portfolioWorkspace.portfolios.length <= 1}
                  className="h-10 rounded-md border border-red-100 bg-red-50 px-3 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  삭제
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                <input
                  value={newPortfolioName}
                  onChange={(event) => setNewPortfolioName(event.target.value)}
                  placeholder="새 포트폴리오 이름"
                  className="h-10 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={createPortfolio}
                  className="h-10 rounded-md bg-slate-950 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800"
                >
                  새 포트폴리오
                </button>
              </div>
            </div>

            {portfolioError ? (
              <p className="mt-4 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm font-bold text-red-800">{portfolioError}</p>
            ) : null}
          </section>

        <form
          id="portfolio-holding-form"
          onSubmit={submitHolding}
          className="rounded-lg border border-line bg-white p-5 shadow-card"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-normal text-muted">Holding Input</p>
              <h2 className="mt-1 text-xl font-bold text-ink">{editingId ? "보유 종목 수정" : "보유 종목 등록"}</h2>
              <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
                수량과 평균 매수가를 입력하면 매입 기준 금액을 포트폴리오에 저장합니다.
              </p>
            </div>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
              >
                수정 취소
              </button>
            ) : null}
          </div>

          <div className="mt-5 grid gap-4">
            <HoldingTickerSearchInput
              value={form.ticker}
              onChange={(ticker) => setForm((current) => ({ ...current, ticker }))}
              onSelect={(result) =>
                setForm((current) => ({
                  ...current,
                  ticker: result.ticker,
                  currency: result.currency && isCurrencyCode(result.currency) ? result.currency : current.currency
                }))
              }
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2">
                <span className="text-sm font-bold text-slate-700">보유 수량</span>
                <input
                  value={form.quantity}
                  onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
                  inputMode="decimal"
                  placeholder="예: 10"
                  className="h-11 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-bold text-slate-700">평균 매수가</span>
                <input
                  value={form.averageBuyPrice}
                  onChange={(event) => setForm((current) => ({ ...current, averageBuyPrice: event.target.value }))}
                  inputMode="decimal"
                  placeholder="예: 120.5"
                  className="h-11 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                />
              </label>
            </div>

            <label className="grid gap-2">
              <span className="text-sm font-bold text-slate-700">매수 통화</span>
              <select
                value={form.currency}
                onChange={(event) =>
                  setForm((current) => ({ ...current, currency: isCurrencyCode(event.target.value) ? event.target.value : "USD" }))
                }
                className="h-11 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-ink outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
              >
                <option value="USD">USD</option>
                <option value="KRW">KRW</option>
              </select>
            </label>

            {form.currency === "USD" ? (
              <label className="grid gap-2">
                <span className="text-sm font-bold text-slate-700">평균 매수 환율</span>
                <input
                  value={form.averageFxRate}
                  onChange={(event) => setForm((current) => ({ ...current, averageFxRate: event.target.value }))}
                  inputMode="decimal"
                  placeholder="예: 1320"
                  className="h-11 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                />
                <span className="text-xs font-semibold leading-5 text-slate-500">
                  선택 입력입니다. 입력하면 원화 기준 주가 손익과 환율 손익을 분리합니다.
                </span>
              </label>
            ) : null}

            <label className="grid gap-2">
              <span className="text-sm font-bold text-slate-700">메모</span>
              <textarea
                value={form.memo}
                onChange={(event) => setForm((current) => ({ ...current, memo: event.target.value }))}
                rows={4}
                placeholder="예: 장기 보유, 반도체 비중 관리 대상"
                className="resize-none rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-semibold leading-6 text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
              />
            </label>
          </div>

          {error ? (
            <p className="mt-4 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm font-bold text-red-800">{error}</p>
          ) : null}

          <button
            type="submit"
            className="mt-5 h-11 w-full rounded-md bg-slate-950 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-200"
          >
            {editingId ? "보유 정보 저장" : "포트폴리오에 추가"}
          </button>
        </form>

        <div className="rounded-lg border border-line bg-white p-5 shadow-card">
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Storage</p>
          <h2 className="mt-1 text-lg font-bold text-ink">저장 방식</h2>
          <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
            현재 단계에서는 여러 포트폴리오와 보유 정보가 이 브라우저의 로컬 저장소에만 저장됩니다. 서버 계정 연동 전까지 다른 기기와 자동 동기화되지는 않습니다.
          </p>
          <div className="mt-4 grid gap-2">
            <button
              type="button"
              onClick={importTossInvestHoldings}
              disabled={isImportingTossHoldings}
              className="h-10 rounded-md border border-teal-200 bg-teal-50 px-3 text-sm font-bold text-teal-800 transition hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isImportingTossHoldings ? "토스 보유 종목 불러오는 중" : "토스 보유 종목 불러오기"}
            </button>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={exportHoldingsCsv}
                className="h-10 rounded-md border border-blue-200 bg-blue-50 px-3 text-sm font-bold text-blue-800 transition hover:bg-blue-100"
              >
                CSV 내보내기
              </button>
              <label className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                CSV 불러오기
                <input type="file" accept=".csv,text/csv" onChange={importHoldingsCsv} className="sr-only" />
              </label>
            </div>
          </div>
          <p className="mt-3 text-xs font-semibold leading-5 text-slate-500">
            토스증권 불러오기는 현재 선택한 포트폴리오에 추가하거나 같은 티커를 갱신합니다. CSV 컬럼은 ticker, quantity, averageBuyPrice, currency, averageFxRate, memo입니다.
          </p>
          {tossImportNotice ? (
            <div className={`mt-3 rounded-md border px-3 py-2 text-sm font-bold ${csvNoticeClass[tossImportNotice.tone]}`}>
              <p>{tossImportNotice.message}</p>
              {tossImportNotice.details && tossImportNotice.details.length > 0 ? (
                <ul className="mt-2 grid gap-1 text-xs font-semibold leading-5">
                  {tossImportNotice.details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          {csvNotice ? (
            <div className={`mt-3 rounded-md border px-3 py-2 text-sm font-bold ${csvNoticeClass[csvNotice.tone]}`}>
              <p>{csvNotice.message}</p>
              {csvNotice.details && csvNotice.details.length > 0 ? (
                <ul className="mt-2 grid gap-1 text-xs font-semibold leading-5">
                  {csvNotice.details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

        <div className="min-w-0 space-y-5">
          <PortfolioSummaryPanel
            rows={portfolioRows}
            summaries={currencySummaries}
            holdingAllocations={holdingAllocations}
            sectorAllocations={sectorAllocations}
            isRefreshing={isRefreshing}
            onRefresh={refreshSnapshots}
          />
        </div>
      </div>

      <div className="min-w-0 space-y-5">
        <PortfolioHeatmapPanel rows={portfolioRows} />

        <PortfolioAlertPanel rows={portfolioRows} />

        <FxGainLossPanel rows={portfolioRows} />

        <PortfolioRiskPanel rows={portfolioRows} />

        <RebalanceSimulatorPanel rows={portfolioRows} />

        <PortfolioDiagnosisPanel rows={portfolioRows} riskWatchItems={riskWatchItems} />

        <PortfolioMonitoringPanel rows={portfolioRows} monitoringItems={portfolioMonitoringItems} />

        <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
          <div className="border-b border-line bg-slate-50/70 px-5 py-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-normal text-muted">Holdings</p>
                <h2 className="mt-1 text-xl font-bold text-ink">등록된 보유 종목</h2>
              </div>
              <p className="text-sm font-semibold text-slate-500">{holdings.length}개</p>
            </div>
          </div>

          {isLoaded && portfolioRows.length > 0 ? (
            <div className="grid gap-3 p-5">
              {portfolioRows.map((row) => {
                const { holding, snapshot } = row;
                const snapshotAssetTypeLabel = snapshot ? getAssetTypeLabel(snapshot.assetType) : null;

                return (
                  <article key={holding.id} className={`rounded-lg border p-4 ${riskToneClass(row)}`}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-black tracking-normal text-ink">{holding.ticker}</h3>
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-600">
                            {holding.currency}
                          </span>
                          {snapshot?.isScoringApplicable ? <RatingBadge rating={snapshot.rating} /> : null}
                          {snapshot && !snapshot.isScoringApplicable ? (
                            <span className="rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs font-bold text-violet-800">
                              {snapshotAssetTypeLabel} 진단 제외
                            </span>
                          ) : null}
                          {riskToneLabel(row) ? (
                            <span className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">
                              {riskToneLabel(row)}
                            </span>
                          ) : null}
                        </div>
                        {holding.memo ? <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">{holding.memo}</p> : null}
                        {snapshot ? (
                          <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                            {snapshot.companyName} · {snapshot.isScoringApplicable ? snapshot.sector : snapshotAssetTypeLabel} · 기준일{" "}
                            {snapshot.dataDate}
                          </p>
                        ) : row.snapshotStatus === "error" ? (
                          <p className="mt-1 text-xs font-bold leading-5 text-red-600">{row.snapshotMessage}</p>
                        ) : (
                          <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">현재가를 불러오는 중입니다.</p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Link
                          href={`/stocks/${encodeURIComponent(holding.ticker)}`}
                          className="inline-flex h-9 items-center rounded-md border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800 transition hover:bg-blue-100"
                        >
                          진단 보기
                        </Link>
                        <button
                          type="button"
                          onClick={() => editHolding(holding)}
                          className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => removeHolding(holding.id)}
                          className="h-9 rounded-md border border-red-100 bg-red-50 px-3 text-xs font-bold text-red-700 transition hover:bg-red-100"
                        >
                          삭제
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 xl:grid-cols-4">
                      {snapshot?.isScoringApplicable ? (
                        <div>
                          <p className="text-xs font-bold text-muted">건강진단</p>
                          <p className="mt-1 font-black tabular-nums text-red-700">위험도 {snapshot.riskScore}</p>
                          <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-500">
                            매력도 {snapshot.attractivenessScore} · 위험 신호 {snapshot.riskSignalCount}건
                          </p>
                        </div>
                      ) : snapshot ? (
                        <div>
                          <p className="text-xs font-bold text-muted">진단 방식</p>
                          <p className="mt-1 font-black text-violet-800">기업 진단 제외</p>
                          <p className="mt-0.5 text-xs font-semibold leading-5 text-slate-500">
                            {snapshotAssetTypeLabel}는 평가금액과 비중만 반영
                          </p>
                        </div>
                      ) : null}
                      <div>
                        <p className="text-xs font-bold text-muted">보유 수량</p>
                        <p className="mt-1 font-black tabular-nums text-ink">{numberFormatter.format(holding.quantity)}</p>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-muted">평균 매수가</p>
                        <p className="mt-1 font-black tabular-nums text-ink">
                          {formatCurrency(holding.averageBuyPrice, holding.currency)}
                        </p>
                        {holding.currency === "USD" && holding.averageFxRate ? (
                          <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-500">
                            매수환율 {formatFxRate(holding.averageFxRate)}원
                          </p>
                        ) : null}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-muted">매입 기준 금액</p>
                        <p className="mt-1 font-black tabular-nums text-ink">{formatCurrency(row.investedValue, holding.currency)}</p>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-muted">현재가 / 평가금액</p>
                        <p className="mt-1 font-black tabular-nums text-ink">
                          {snapshot ? formatCurrency(snapshot.price, snapshot.currency) : "조회 중"}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-500">
                          {row.currentValue !== null ? formatCurrency(row.currentValue, row.currentCurrency) : "데이터 없음"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-bold text-muted">손익 / 비중</p>
                        <p className={`mt-1 font-black tabular-nums ${gainTextClass(row.gainLoss)}`}>
                          {row.isComparable ? formatSignedCurrency(row.gainLoss, holding.currency) : "계산 제외"}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold tabular-nums text-slate-500">
                          {row.isComparable ? formatPercentValue(row.gainLossPercent) : "통화 확인 필요"} · 비중{" "}
                          {formatPercentValue(row.weightPercent)}
                        </p>
                      </div>
                    </div>
                    {snapshot && !row.isComparable ? (
                      <p className="mt-3 rounded-md border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">
                        매수 통화는 {holding.currency}, 현재가 통화는 {snapshot.currency}입니다. 기본 통화별 손익에서는 제외하고,
                        환율 반영 손익 패널에서 별도로 확인해 주세요.
                      </p>
                    ) : null}
                    {snapshot && !snapshot.isScoringApplicable ? (
                      <p className="mt-3 rounded-md border border-violet-100 bg-violet-50 px-3 py-2 text-xs font-bold leading-5 text-violet-800">
                        {snapshotAssetTypeLabel}는 기업 재무제표 기반 건강진단에서 제외됩니다. 포트폴리오 평가금액, 손익,
                        비중 계산에는 계속 포함됩니다.
                      </p>
                    ) : null}
                    {snapshot && !snapshot.isScoringApplicable ? (
                      <EtfHoldingsPreview
                        holdings={snapshot.etfTopHoldings ?? []}
                        heldTickerSet={heldTickerSet}
                        portfolioWeightPercent={row.weightPercent}
                      />
                    ) : null}
                    {snapshot && snapshot.riskSignals.length > 0 ? (
                      <div className="mt-3 rounded-md border border-slate-200 bg-white/80 px-3 py-3">
                        <p className="text-xs font-bold text-slate-500">주요 위험 신호</p>
                        <ul className="mt-2 grid gap-1.5">
                          {snapshot.riskSignals.slice(0, 2).map((signal, index) => (
                            <li key={`${holding.id}-inline-risk-${index}`} className="text-xs font-semibold leading-5 text-slate-700">
                              {signal}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {snapshot && snapshot.monitoringItems.length > 0 ? (
                      <div className="mt-3 rounded-md border border-blue-100 bg-blue-50/50 px-3 py-3">
                        <p className="text-xs font-bold text-blue-800">다음 확인 지표</p>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {snapshot.monitoringItems.slice(0, 2).map((item) => (
                            <div key={`${holding.id}-monitoring-${item.category}-${item.label}`} className="rounded-md bg-white px-3 py-2">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-black text-ink">{item.label}</p>
                                <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-bold ${monitoringPriorityClass[item.priority]}`}>
                                  {item.priority}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] font-semibold leading-4 text-slate-600">{item.nextCheck}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm font-bold text-slate-700">아직 등록된 보유 종목이 없습니다.</p>
              <p className="mx-auto mt-2 max-w-sm text-xs font-semibold leading-6 text-slate-500">
                왼쪽 입력 영역에서 티커, 수량, 평균 매수가를 입력해 첫 보유 종목을 추가해 보세요.
              </p>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
