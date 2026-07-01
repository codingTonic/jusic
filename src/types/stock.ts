export type Rating = "우량 후보" | "관찰 후보" | "고위험" | "매력 낮음" | "중립";

export type MetricStatus = "좋음" | "보통" | "주의";

export type CurrencyCode = "USD" | "KRW";

export type ExploreCategory = "us-large-cap" | "kr-large-cap" | "tech-ai";

export type AssetType = "equity" | "etf" | "fund" | "unknown";

export type AnalysisMode = "company" | "etf-excluded";

export interface EtfHolding {
  symbol: string;
  name: string;
  weightPercent: number;
}

export interface EtfSectorWeight {
  sector: string;
  weightPercent: number;
}

export interface EtfProfile {
  family: string | null;
  category: string | null;
  legalType: string | null;
  totalAssets: number | null;
  navPrice: number | null;
  expenseRatio: number | null;
  dividendYield: number | null;
  ytdReturn: number | null;
  threeYearAverageReturn: number | null;
  fiveYearAverageReturn: number | null;
  beta3Year: number | null;
  annualHoldingsTurnover: number | null;
  fundInceptionDate: string | null;
  averageVolume: number | null;
  bid: number | null;
  ask: number | null;
  stockPosition: number | null;
  bondPosition: number | null;
  cashPosition: number | null;
  otherPosition: number | null;
  topHoldings: EtfHolding[];
  sectorWeightings: EtfSectorWeight[];
}

export interface YearlyValue {
  year: number;
  value: number | null;
}

export interface QuarterlyValue {
  period: string;
  date: string;
  value: number | null;
}

export interface StockMetrics {
  /**
   * 최근 확정 실적 기준 PER입니다. provider가 trailing PER를 제공하지 않으면 null일 수 있습니다.
   */
  per: number | null;
  /**
   * 향후 예상 이익 기준 PER입니다. provider가 forward PER를 제공할 때만 표시합니다.
   */
  forwardPer?: number | null;
  pbr: number | null;
  psr: number | null;
  roe: number | null;
  operatingMargin: number | null;
  netMargin: number | null;
  revenueGrowthYoY: number | null;
  epsGrowthYoY: number | null;
  fcfYield: number | null;
  debtToEquity: number | null;
  interestCoverage: number | null;
  operatingCashFlow: number | null;
  freeCashFlow: number | null;
}

export interface HistoricalPricePoint {
  date: string;
  value: number;
}

export interface StockHistorical {
  revenue: YearlyValue[];
  operatingIncome: YearlyValue[];
  freeCashFlow: YearlyValue[];
  per: YearlyValue[];
  quarterly?: {
    revenue: QuarterlyValue[];
    operatingIncome: QuarterlyValue[];
    freeCashFlow: QuarterlyValue[];
    per: QuarterlyValue[];
  };
  price?: HistoricalPricePoint[];
}

export interface StockData {
  ticker: string;
  companyName: string;
  exchange: string;
  sector: string;
  industry: string;
  assetType?: AssetType;
  etfProfile?: EtfProfile;
  currency: CurrencyCode;
  price: number;
  marketCap: number;
  dataDate: string;
  metrics: StockMetrics;
  historical: StockHistorical;
  businessRisks: string[];
  dataQualityNotes?: string[];
}

export type ScoreImpactTone = "positive" | "negative" | "neutral";

export interface ScoreBreakdownItem {
  label: string;
  value: string;
  impact: number;
  maxImpact?: number;
  tone: ScoreImpactTone;
  description: string;
}

export interface ScoreBreakdown {
  attractiveness: {
    finalScore: number;
    items: ScoreBreakdownItem[];
    metricImpacts: ScoreBreakdownItem[];
  };
  risk: {
    baseScore: number;
    finalScore: number;
    items: ScoreBreakdownItem[];
  };
}

export interface ScoringResult {
  analysisMode?: AnalysisMode;
  isScoringApplicable?: boolean;
  attractivenessScore: number;
  riskScore: number;
  qualityScore: number;
  growthScore: number;
  valuationScore: number;
  cashflowScore: number;
  financialSafetyScore: number;
  scoreBreakdown?: ScoreBreakdown;
  peerValuationAdjustment?: {
    applied: boolean;
    peerCount: number;
    baseValuationScore: number;
    adjustedValuationScore: number;
    delta: number;
    summary: string;
    signals: string[];
  };
  rating: Rating;
  positiveSignals: string[];
  riskSignals: string[];
  explanation: string;
}

export interface ExploreStock {
  ticker: string;
  companyName: string;
  price: number;
  changePercent: number;
  currency: CurrencyCode;
}

export interface StockSearchResult {
  ticker: string;
  companyName: string;
  exchange?: string;
  sector?: string;
  industry?: string;
  currency?: CurrencyCode;
  source: "provider" | "suggestion";
}
