import YahooFinance from "yahoo-finance2";
import { getKoreanCompanyName } from "@/lib/koreanNames";
import type { CurrencyCode } from "@/types/stock";
import type { TrendingStock, TrendingStockRegion, TrendingStocksResponse } from "@/types/market";

const yf = new YahooFinance({ suppressNotices: ["yahooSurvey", "ripHistorical"] });

const TRENDING_TTL_SECONDS = 60 * 60 * 24;
const MIN_LIVE_RESULTS = 6;

type TrendingCandidate = {
  ticker: string;
  displayTicker?: string;
  fallbackName: string;
  region: TrendingStockRegion;
  market: string;
  currency: CurrencyCode;
  tags: string[];
  themeBoost: number;
  fallbackPrice: number;
  fallbackMarketCap: number;
};

type QuoteLike = Record<string, unknown>;

type TrendingCache = {
  dateKey: string;
  expiresAt: number;
  response: TrendingStocksResponse;
};

let trendingCache: TrendingCache | null = null;
let trendingInFlight: Promise<TrendingStocksResponse> | null = null;

const trendingUniverse: TrendingCandidate[] = [
  { ticker: "NVDA", fallbackName: "NVIDIA Corporation", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 반도체", "GPU"], themeBoost: 18, fallbackPrice: 207.66, fallbackMarketCap: 5114000000000 },
  { ticker: "AVGO", fallbackName: "Broadcom Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 반도체", "네트워크"], themeBoost: 17, fallbackPrice: 395.96, fallbackMarketCap: 2115300000000 },
  { ticker: "MU", fallbackName: "Micron Technology, Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["HBM", "메모리"], themeBoost: 17, fallbackPrice: 954.93, fallbackMarketCap: 1095000000000 },
  { ticker: "MRVL", fallbackName: "Marvell Technology, Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 인프라", "네트워크"], themeBoost: 16, fallbackPrice: 287.36, fallbackMarketCap: 179300000000 },
  { ticker: "AMD", fallbackName: "Advanced Micro Devices, Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 반도체", "GPU"], themeBoost: 15, fallbackPrice: 165.2, fallbackMarketCap: 268000000000 },
  { ticker: "INTC", fallbackName: "Intel Corporation", region: "US", market: "NASDAQ", currency: "USD", tags: ["반도체", "파운드리"], themeBoost: 12, fallbackPrice: 109.82, fallbackMarketCap: 576400000000 },
  { ticker: "TSM", fallbackName: "Taiwan Semiconductor Manufacturing Company", region: "US", market: "NYSE", currency: "USD", tags: ["파운드리", "AI 공급망"], themeBoost: 15, fallbackPrice: 282.3, fallbackMarketCap: 1440000000000 },
  { ticker: "ASML", fallbackName: "ASML Holding N.V.", region: "US", market: "NASDAQ", currency: "USD", tags: ["반도체 장비", "EUV"], themeBoost: 14, fallbackPrice: 960.1, fallbackMarketCap: 381000000000 },
  { ticker: "SMCI", fallbackName: "Super Micro Computer, Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 서버", "데이터센터"], themeBoost: 13, fallbackPrice: 43.73, fallbackMarketCap: 27700000000 },
  { ticker: "PLTR", fallbackName: "Palantir Technologies Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 소프트웨어", "데이터"], themeBoost: 13, fallbackPrice: 146.04, fallbackMarketCap: 335330000000 },
  { ticker: "MSFT", fallbackName: "Microsoft Corporation", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 플랫폼", "클라우드"], themeBoost: 12, fallbackPrice: 505.1, fallbackMarketCap: 3750000000000 },
  { ticker: "GOOGL", fallbackName: "Alphabet Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 플랫폼", "검색"], themeBoost: 12, fallbackPrice: 361.65, fallbackMarketCap: 4374100000000 },
  { ticker: "META", fallbackName: "Meta Platforms, Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["AI 플랫폼", "광고"], themeBoost: 11, fallbackPrice: 585.39, fallbackMarketCap: 1460000000000 },
  { ticker: "AMZN", fallbackName: "Amazon.com, Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["클라우드", "AI 인프라"], themeBoost: 11, fallbackPrice: 245.14, fallbackMarketCap: 2911300000000 },
  { ticker: "TSLA", fallbackName: "Tesla, Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["자율주행", "로봇"], themeBoost: 10, fallbackPrice: 408.81, fallbackMarketCap: 1636700000000 },
  { ticker: "RGTI", fallbackName: "Rigetti Computing, Inc.", region: "US", market: "NASDAQ", currency: "USD", tags: ["양자컴퓨팅", "고변동"], themeBoost: 9, fallbackPrice: 21.73, fallbackMarketCap: 8500000000 },
  { ticker: "IONQ", fallbackName: "IonQ, Inc.", region: "US", market: "NYSE", currency: "USD", tags: ["양자컴퓨팅", "고변동"], themeBoost: 9, fallbackPrice: 62.72, fallbackMarketCap: 26900000000 },
  { ticker: "005930.KS", displayTicker: "005930", fallbackName: "삼성전자", region: "KR", market: "KRX", currency: "KRW", tags: ["HBM", "메모리"], themeBoost: 17, fallbackPrice: 75100, fallbackMarketCap: 448000000000000 },
  { ticker: "000660.KS", displayTicker: "000660", fallbackName: "SK하이닉스", region: "KR", market: "KRX", currency: "KRW", tags: ["HBM", "AI 메모리"], themeBoost: 18, fallbackPrice: 312000, fallbackMarketCap: 227000000000000 },
  { ticker: "042700.KS", displayTicker: "042700", fallbackName: "한미반도체", region: "KR", market: "KRX", currency: "KRW", tags: ["반도체 장비", "HBM"], themeBoost: 15, fallbackPrice: 155000, fallbackMarketCap: 15000000000000 },
  { ticker: "009150.KS", displayTicker: "009150", fallbackName: "삼성전기", region: "KR", market: "KRX", currency: "KRW", tags: ["AI 부품", "기판"], themeBoost: 13, fallbackPrice: 185000, fallbackMarketCap: 13800000000000 },
  { ticker: "066570.KS", displayTicker: "066570", fallbackName: "LG전자", region: "KR", market: "KRX", currency: "KRW", tags: ["AI 디바이스", "전장"], themeBoost: 12, fallbackPrice: 152000, fallbackMarketCap: 24900000000000 },
  { ticker: "011070.KS", displayTicker: "011070", fallbackName: "LG이노텍", region: "KR", market: "KRX", currency: "KRW", tags: ["AI 부품", "전장"], themeBoost: 11, fallbackPrice: 276000, fallbackMarketCap: 6500000000000 },
  { ticker: "267260.KS", displayTicker: "267260", fallbackName: "HD현대일렉트릭", region: "KR", market: "KRX", currency: "KRW", tags: ["전력기기", "데이터센터"], themeBoost: 13, fallbackPrice: 402000, fallbackMarketCap: 14500000000000 },
  { ticker: "010120.KS", displayTicker: "010120", fallbackName: "LS ELECTRIC", region: "KR", market: "KRX", currency: "KRW", tags: ["전력기기", "AI 인프라"], themeBoost: 12, fallbackPrice: 242000, fallbackMarketCap: 7300000000000 },
  { ticker: "012450.KS", displayTicker: "012450", fallbackName: "한화에어로스페이스", region: "KR", market: "KRX", currency: "KRW", tags: ["방산", "수출"], themeBoost: 12, fallbackPrice: 512000, fallbackMarketCap: 23500000000000 },
  { ticker: "064350.KS", displayTicker: "064350", fallbackName: "현대로템", region: "KR", market: "KRX", currency: "KRW", tags: ["방산", "철도"], themeBoost: 10, fallbackPrice: 84500, fallbackMarketCap: 9200000000000 },
  { ticker: "329180.KS", displayTicker: "329180", fallbackName: "HD현대중공업", region: "KR", market: "KRX", currency: "KRW", tags: ["조선", "방산"], themeBoost: 11, fallbackPrice: 318000, fallbackMarketCap: 28200000000000 },
  { ticker: "010140.KS", displayTicker: "010140", fallbackName: "삼성중공업", region: "KR", market: "KRX", currency: "KRW", tags: ["조선", "LNG"], themeBoost: 10, fallbackPrice: 18500, fallbackMarketCap: 16200000000000 },
  { ticker: "035420.KS", displayTicker: "035420", fallbackName: "NAVER", region: "KR", market: "KRX", currency: "KRW", tags: ["AI 플랫폼", "검색"], themeBoost: 10, fallbackPrice: 231000, fallbackMarketCap: 37500000000000 }
];

const numberFormatter = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 });
const compactFormatter = new Intl.NumberFormat("ko-KR", { notation: "compact", maximumFractionDigits: 1 });

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toIsoTime(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const milliseconds = value > 10_000_000_000 ? value : value * 1000;
    const date = new Date(milliseconds);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

function getKstDateParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: get("year"),
    month: get("month"),
    day: get("day")
  };
}

function getKstDateKey(now = new Date()) {
  const { year, month, day } = getKstDateParts(now);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getNextKstMidnight(now = new Date()) {
  const { year, month, day } = getKstDateParts(now);
  const nextMidnightUtc = new Date(Date.UTC(year, month - 1, day + 1, -9, 0, 0, 0));

  if (nextMidnightUtc.getTime() <= now.getTime()) {
    return new Date(now.getTime() + TRENDING_TTL_SECONDS * 1000);
  }

  return nextMidnightUtc;
}

function hashString(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function formatVolume(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "거래량 정보 부족";
  return `${compactFormatter.format(value)}주 거래`;
}

function buildReason({
  candidate,
  changePercent,
  volume,
  volumeRatio
}: {
  candidate: TrendingCandidate;
  changePercent: number;
  volume: number | null;
  volumeRatio: number | null;
}) {
  const reasons: string[] = [];

  if (volumeRatio !== null && volumeRatio >= 1.5) {
    reasons.push(`거래량이 평소 대비 ${numberFormatter.format(volumeRatio)}배`);
  } else if (volume !== null) {
    reasons.push(formatVolume(volume));
  }

  if (Math.abs(changePercent) >= 2) {
    reasons.push(`당일 ${formatPercent(changePercent)} 변동`);
  }

  if (candidate.tags.length > 0) {
    reasons.push(`${candidate.tags[0]} 테마`);
  }

  return reasons.slice(0, 3).join(" · ") || "테마 후보군에서 시세 변화를 관찰 중";
}

function buildRiskNote(changePercent: number, volumeRatio: number | null) {
  if (Math.abs(changePercent) >= 8 || (volumeRatio !== null && volumeRatio >= 3)) {
    return "단기 변동성이 큰 구간입니다. 재무 점수와 밸류에이션을 함께 확인하세요.";
  }
  if (Math.abs(changePercent) >= 4) {
    return "가격 움직임이 큰 편입니다. 뉴스성 급등락인지 확인이 필요합니다.";
  }
  return "관심 후보일 뿐 매수 신호는 아닙니다. 진단 화면에서 실적과 현금흐름을 확인하세요.";
}

export function calculateAttentionScore({
  changePercent,
  volume,
  averageVolume,
  marketCap,
  themeBoost
}: {
  changePercent: number;
  volume: number | null;
  averageVolume: number | null;
  marketCap: number | null;
  themeBoost: number;
}) {
  const absChangeScore = Math.min(40, Math.abs(changePercent) * 4);
  const volumeRatio = volume !== null && averageVolume !== null && averageVolume > 0 ? volume / averageVolume : null;
  const volumeScore = volumeRatio === null ? 0 : Math.min(28, Math.max(0, (volumeRatio - 0.7) * 13));
  const dollarVolume = volume !== null ? volume : 0;
  const liquidityScore = dollarVolume > 0 ? Math.min(14, Math.log10(dollarVolume + 1) * 1.4) : 0;
  const marketCapScore = marketCap !== null && marketCap > 0 ? Math.min(10, Math.max(0, Math.log10(marketCap) - 9)) : 0;

  return Math.round(absChangeScore + volumeScore + liquidityScore + marketCapScore + themeBoost);
}

function toTrendingStock(candidate: TrendingCandidate, quote: QuoteLike): TrendingStock | null {
  const price = toNumber(quote.regularMarketPrice ?? quote.postMarketPrice ?? quote.preMarketPrice) ?? candidate.fallbackPrice;
  const changePercent = toNumber(quote.regularMarketChangePercent ?? quote.postMarketChangePercent ?? quote.preMarketChangePercent) ?? 0;
  const volume = toNumber(quote.regularMarketVolume ?? quote.volume);
  const averageVolume = toNumber(quote.averageDailyVolume3Month ?? quote.averageDailyVolume10Day);
  const volumeRatio = volume !== null && averageVolume !== null && averageVolume > 0 ? volume / averageVolume : null;
  const marketCap = toNumber(quote.marketCap) ?? candidate.fallbackMarketCap;
  const quoteSymbol = typeof quote.symbol === "string" ? quote.symbol : candidate.ticker;
  const rawName = typeof quote.longName === "string" ? quote.longName : typeof quote.shortName === "string" ? quote.shortName : candidate.fallbackName;

  if (!Number.isFinite(price) || price <= 0) return null;

  return {
    ticker: candidate.ticker,
    displayTicker: candidate.displayTicker ?? candidate.ticker.replace(/\.(KS|KQ)$/u, ""),
    companyName: getKoreanCompanyName(quoteSymbol, rawName),
    region: candidate.region,
    market: candidate.market,
    currency: candidate.currency,
    price,
    changePercent,
    direction: changePercent > 0.1 ? "up" : changePercent < -0.1 ? "down" : "flat",
    volume,
    averageVolume,
    volumeRatio,
    marketCap,
    attentionScore: calculateAttentionScore({
      changePercent,
      volume,
      averageVolume,
      marketCap,
      themeBoost: candidate.themeBoost
    }),
    tags: candidate.tags,
    reason: buildReason({ candidate, changePercent, volume, volumeRatio }),
    riskNote: buildRiskNote(changePercent, volumeRatio),
    dataTime: toIsoTime(quote.regularMarketTime ?? quote.postMarketTime ?? quote.preMarketTime)
  };
}

function toFallbackTrendingStock(candidate: TrendingCandidate, dateKey: string): TrendingStock {
  const hash = hashString(`${dateKey}:${candidate.ticker}`);
  const changeSeed = ((hash % 1901) - 950) / 100;
  const volumeMultiplier = 0.8 + ((hash >>> 8) % 240) / 100;
  const volume = Math.round(Math.max(100_000, candidate.fallbackMarketCap / Math.max(candidate.fallbackPrice, 1) / 900) * volumeMultiplier);
  const averageVolume = Math.round(volume / Math.max(0.8, volumeMultiplier));
  const volumeRatio = volume / averageVolume;

  return {
    ticker: candidate.ticker,
    displayTicker: candidate.displayTicker ?? candidate.ticker.replace(/\.(KS|KQ)$/u, ""),
    companyName: getKoreanCompanyName(candidate.ticker, candidate.fallbackName),
    region: candidate.region,
    market: candidate.market,
    currency: candidate.currency,
    price: candidate.fallbackPrice,
    changePercent: changeSeed,
    direction: changeSeed > 0.1 ? "up" : changeSeed < -0.1 ? "down" : "flat",
    volume,
    averageVolume,
    volumeRatio,
    marketCap: candidate.fallbackMarketCap,
    attentionScore: calculateAttentionScore({
      changePercent: changeSeed,
      volume,
      averageVolume,
      marketCap: candidate.fallbackMarketCap,
      themeBoost: candidate.themeBoost
    }),
    tags: candidate.tags,
    reason: buildReason({ candidate, changePercent: changeSeed, volume, volumeRatio }),
    riskNote: buildRiskNote(changeSeed, volumeRatio),
    dataTime: null
  };
}

async function fetchCandidateQuote(candidate: TrendingCandidate) {
  try {
    const quote = await yf.quote(candidate.ticker);
    return { candidate, quote: quote as QuoteLike, error: null };
  } catch (error) {
    return { candidate, quote: null, error };
  }
}

async function buildTrendingStocks(options: { limit?: number } = {}): Promise<TrendingStocksResponse> {
  const limit = Math.max(1, Math.min(options.limit ?? 12, 24));
  const now = new Date();
  const dateKey = getKstDateKey(now);
  const expiresAt = getNextKstMidnight(now);
  const results = await Promise.all(trendingUniverse.map(fetchCandidateQuote));
  const failedSymbols = results.filter((result) => result.error).map((result) => result.candidate.ticker);
  const liveStocks = results
    .map((result) => (result.quote ? toTrendingStock(result.candidate, result.quote) : null))
    .filter((stock): stock is TrendingStock => stock !== null);
  const useFallback = liveStocks.length < MIN_LIVE_RESULTS;
  const stocks = (useFallback ? trendingUniverse.map((candidate) => toFallbackTrendingStock(candidate, dateKey)) : liveStocks)
    .sort((left, right) => right.attentionScore - left.attentionScore)
    .slice(0, limit);

  return {
    generatedAt: now.toISOString(),
    dateKey,
    source: useFallback ? "내장 일별 후보군" : "Yahoo Finance quote API",
    isFallback: useFallback,
    universeCount: trendingUniverse.length,
    quoteCount: liveStocks.length,
    failedSymbols,
    cache: {
      ttlSeconds: Math.max(60, Math.round((expiresAt.getTime() - now.getTime()) / 1000)),
      expiresAt: expiresAt.toISOString()
    },
    stocks
  };
}

export async function getTrendingStocks(options: { refresh?: boolean; limit?: number } = {}) {
  const now = Date.now();
  const dateKey = getKstDateKey();

  if (!options.refresh && trendingCache && trendingCache.dateKey === dateKey && trendingCache.expiresAt > now) {
    return {
      ...trendingCache.response,
      stocks: trendingCache.response.stocks.slice(0, Math.max(1, Math.min(options.limit ?? trendingCache.response.stocks.length, 24)))
    };
  }

  if (!options.refresh && trendingInFlight) {
    const response = await trendingInFlight;
    return {
      ...response,
      stocks: response.stocks.slice(0, Math.max(1, Math.min(options.limit ?? response.stocks.length, 24)))
    };
  }

  const request = buildTrendingStocks({ limit: Math.max(options.limit ?? 12, 24) });
  trendingInFlight = request;

  try {
    const response = await request;
    trendingCache = {
      dateKey: response.dateKey,
      expiresAt: new Date(response.cache.expiresAt).getTime(),
      response
    };

    return {
      ...response,
      stocks: response.stocks.slice(0, Math.max(1, Math.min(options.limit ?? response.stocks.length, 24)))
    };
  } finally {
    if (trendingInFlight === request) {
      trendingInFlight = null;
    }
  }
}
