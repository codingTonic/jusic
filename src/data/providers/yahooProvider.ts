import YahooFinance from "yahoo-finance2";
import type {
  AssetType,
  EtfHolding,
  EtfProfile,
  EtfSectorWeight,
  ExploreCategory,
  ExploreStock,
  QuarterlyValue,
  StockData,
  StockSearchResult,
  YearlyValue
} from "@/types/stock";
import type { StockDataProvider } from "./types";
import { normalizeAssetType } from "@/lib/assetType";
import { getKoreanCompanyName } from "@/lib/koreanNames";

const yf = new YahooFinance({ suppressNotices: ["yahooSurvey", "ripHistorical"] });

type KnownSearchSuggestion = StockSearchResult & { aliases?: string[] };

const normalizeSearchText = (value: string) => value.trim().toUpperCase().replace(/\s+/g, "");

const US_SEARCH_SUGGESTIONS: KnownSearchSuggestion[] = [
  { ticker: "AAPL", companyName: "Apple Inc.(애플)", exchange: "NASDAQ", sector: "Technology", source: "suggestion", aliases: ["애플"] },
  { ticker: "MSFT", companyName: "Microsoft Corporation(마이크로소프트)", exchange: "NASDAQ", sector: "Technology", source: "suggestion", aliases: ["마이크로소프트", "MS"] },
  { ticker: "NVDA", companyName: "NVIDIA Corporation(엔비디아)", exchange: "NASDAQ", sector: "Technology", source: "suggestion", aliases: ["엔비디아", "NVIDIA"] },
  { ticker: "GOOGL", companyName: "Alphabet Inc.(알파벳)", exchange: "NASDAQ", sector: "Communication Services", source: "suggestion", aliases: ["구글", "알파벳", "GOOGLE"] },
  { ticker: "META", companyName: "Meta Platforms, Inc.(메타)", exchange: "NASDAQ", sector: "Communication Services", source: "suggestion", aliases: ["메타", "페이스북"] },
  { ticker: "AMD", companyName: "Advanced Micro Devices, Inc.(AMD)", exchange: "NASDAQ", sector: "Technology", source: "suggestion", aliases: ["AMD"] },
  { ticker: "AVGO", companyName: "Broadcom Inc.(브로드컴)", exchange: "NASDAQ", sector: "Technology", source: "suggestion", aliases: ["브로드컴", "BROADCOM"] },
  { ticker: "TSM", companyName: "Taiwan Semiconductor Manufacturing Company(TSMC)", exchange: "NYSE", sector: "Technology", source: "suggestion", aliases: ["TSMC", "대만반도체"] }
];

const KOREAN_SEARCH_SUGGESTIONS: KnownSearchSuggestion[] = [
  { ticker: "005930.KS", companyName: "삼성전자", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["삼성", "삼성전자", "Samsung Electronics"] },
  { ticker: "009150.KS", companyName: "Samsung Electro-Mechanics Co., Ltd.(삼성전기)", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["삼성", "삼성전기", "삼성 전기", "Samsung Electro-Mechanics"] },
  { ticker: "006400.KS", companyName: "삼성SDI", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["삼성", "삼성SDI", "삼성 에스디아이", "Samsung SDI"] },
  { ticker: "207940.KS", companyName: "삼성바이오로직스", exchange: "KRX", sector: "Healthcare", source: "suggestion", aliases: ["삼성", "삼성바이오", "삼성바이오로직스", "Samsung Biologics"] },
  { ticker: "028260.KS", companyName: "삼성물산", exchange: "KRX", sector: "Industrials", source: "suggestion", aliases: ["삼성", "삼성물산", "Samsung C&T"] },
  { ticker: "032830.KS", companyName: "삼성생명", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["삼성", "삼성생명", "Samsung Life"] },
  { ticker: "018260.KS", companyName: "삼성에스디에스", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["삼성", "삼성SDS", "삼성 에스디에스", "Samsung SDS"] },
  { ticker: "010140.KS", companyName: "삼성중공업", exchange: "KRX", sector: "Industrials", source: "suggestion", aliases: ["삼성", "삼성중공업", "Samsung Heavy"] },
  { ticker: "016360.KS", companyName: "삼성증권", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["삼성", "삼성증권", "Samsung Securities"] },
  { ticker: "029780.KS", companyName: "삼성카드", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["삼성", "삼성카드", "Samsung Card"] },
  { ticker: "000810.KS", companyName: "삼성화재", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["삼성", "삼성화재", "Samsung Fire"] },
  { ticker: "003550.KS", companyName: "LG", exchange: "KRX", sector: "Industrials", source: "suggestion", aliases: ["LG", "엘지", "LG지주"] },
  { ticker: "066570.KS", companyName: "LG전자", exchange: "KRX", sector: "Consumer Electronics", source: "suggestion", aliases: ["LG", "엘지", "LG전자", "엘지전자", "LG Electronics"] },
  { ticker: "051910.KS", companyName: "LG화학", exchange: "KRX", sector: "Materials", source: "suggestion", aliases: ["LG", "엘지", "LG화학", "엘지화학", "LG Chem"] },
  { ticker: "373220.KS", companyName: "LG에너지솔루션", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["LG", "엘지", "LG엔솔", "LG에너지솔루션", "엘지에너지솔루션", "LG Energy Solution"] },
  { ticker: "032640.KS", companyName: "LG유플러스", exchange: "KRX", sector: "Communication Services", source: "suggestion", aliases: ["LG", "엘지", "LG유플러스", "엘지유플러스", "LG Uplus"] },
  { ticker: "011070.KS", companyName: "LG이노텍", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["LG", "엘지", "LG이노텍", "엘지이노텍", "LG Innotek"] },
  { ticker: "051900.KS", companyName: "LG생활건강", exchange: "KRX", sector: "Consumer Staples", source: "suggestion", aliases: ["LG", "엘지", "LG생활건강", "엘지생활건강", "LG H&H"] },
  { ticker: "034220.KS", companyName: "LG디스플레이", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["LG", "엘지", "LG디스플레이", "엘지디스플레이", "LG Display"] },
  { ticker: "000660.KS", companyName: "SK하이닉스", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["SK", "에스케이", "하이닉스", "SK하이닉스", "SK Hynix"] },
  { ticker: "034730.KS", companyName: "SK", exchange: "KRX", sector: "Industrials", source: "suggestion", aliases: ["SK", "에스케이", "SK지주"] },
  { ticker: "096770.KS", companyName: "SK이노베이션", exchange: "KRX", sector: "Energy", source: "suggestion", aliases: ["SK", "에스케이", "SK이노베이션", "SK Innovation"] },
  { ticker: "017670.KS", companyName: "SK텔레콤", exchange: "KRX", sector: "Communication Services", source: "suggestion", aliases: ["SK", "에스케이", "SK텔레콤", "SKT"] },
  { ticker: "011790.KS", companyName: "SKC", exchange: "KRX", sector: "Materials", source: "suggestion", aliases: ["SK", "에스케이", "SKC"] },
  { ticker: "326030.KS", companyName: "SK바이오팜", exchange: "KRX", sector: "Healthcare", source: "suggestion", aliases: ["SK", "에스케이", "SK바이오팜", "SK Biopharmaceuticals"] },
  { ticker: "302440.KS", companyName: "SK바이오사이언스", exchange: "KRX", sector: "Healthcare", source: "suggestion", aliases: ["SK", "에스케이", "SK바이오사이언스", "SK Bioscience"] },
  { ticker: "361610.KS", companyName: "SK아이이테크놀로지", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["SK", "에스케이", "SKIET", "SK아이이테크놀로지"] },
  { ticker: "402340.KS", companyName: "SK스퀘어", exchange: "KRX", sector: "Technology", source: "suggestion", aliases: ["SK", "에스케이", "SK스퀘어", "SK Square"] },
  { ticker: "005380.KS", companyName: "현대자동차", exchange: "KRX", sector: "Consumer Discretionary", source: "suggestion", aliases: ["현대", "현대차", "현대자동차", "Hyundai Motor"] },
  { ticker: "000270.KS", companyName: "기아", exchange: "KRX", sector: "Consumer Discretionary", source: "suggestion", aliases: ["기아", "KIA"] },
  { ticker: "012330.KS", companyName: "현대모비스", exchange: "KRX", sector: "Consumer Discretionary", source: "suggestion", aliases: ["현대", "현대모비스", "Hyundai Mobis"] },
  { ticker: "011210.KS", companyName: "현대위아", exchange: "KRX", sector: "Consumer Discretionary", source: "suggestion", aliases: ["현대", "현대위아", "Hyundai Wia"] },
  { ticker: "004020.KS", companyName: "현대제철", exchange: "KRX", sector: "Materials", source: "suggestion", aliases: ["현대", "현대제철", "Hyundai Steel"] },
  { ticker: "086280.KS", companyName: "현대글로비스", exchange: "KRX", sector: "Industrials", source: "suggestion", aliases: ["현대", "현대글로비스", "Hyundai Glovis"] },
  { ticker: "064350.KS", companyName: "현대로템", exchange: "KRX", sector: "Industrials", source: "suggestion", aliases: ["현대", "현대로템", "Hyundai Rotem"] },
  { ticker: "005490.KS", companyName: "POSCO홀딩스", exchange: "KRX", sector: "Materials", source: "suggestion", aliases: ["포스코", "포스코홀딩스", "POSCO"] },
  { ticker: "003670.KS", companyName: "포스코퓨처엠", exchange: "KRX", sector: "Materials", source: "suggestion", aliases: ["포스코", "포스코퓨처엠", "POSCO Future M"] },
  { ticker: "047050.KS", companyName: "포스코인터내셔널", exchange: "KRX", sector: "Industrials", source: "suggestion", aliases: ["포스코", "포스코인터내셔널", "POSCO International"] },
  { ticker: "035420.KS", companyName: "NAVER", exchange: "KRX", sector: "Communication Services", source: "suggestion", aliases: ["네이버", "NAVER"] },
  { ticker: "035720.KS", companyName: "카카오", exchange: "KRX", sector: "Communication Services", source: "suggestion", aliases: ["카카오", "Kakao"] },
  { ticker: "323410.KS", companyName: "카카오뱅크", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["카카오", "카카오뱅크", "KakaoBank"] },
  { ticker: "377300.KS", companyName: "카카오페이", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["카카오", "카카오페이", "Kakao Pay"] },
  { ticker: "293490.KQ", companyName: "카카오게임즈", exchange: "KOSDAQ", sector: "Communication Services", source: "suggestion", aliases: ["카카오", "카카오게임즈", "Kakao Games"] },
  { ticker: "068270.KS", companyName: "셀트리온", exchange: "KRX", sector: "Healthcare", source: "suggestion", aliases: ["셀트리온", "Celltrion"] },
  { ticker: "128940.KS", companyName: "한미약품", exchange: "KRX", sector: "Healthcare", source: "suggestion", aliases: ["한미약품", "Hanmi"] },
  { ticker: "196170.KQ", companyName: "알테오젠", exchange: "KOSDAQ", sector: "Healthcare", source: "suggestion", aliases: ["알테오젠", "Alteogen"] },
  { ticker: "086520.KQ", companyName: "에코프로", exchange: "KOSDAQ", sector: "Materials", source: "suggestion", aliases: ["에코프로", "EcoPro"] },
  { ticker: "247540.KQ", companyName: "에코프로비엠", exchange: "KOSDAQ", sector: "Materials", source: "suggestion", aliases: ["에코프로", "에코프로비엠", "EcoPro BM"] },
  { ticker: "066970.KQ", companyName: "엘앤에프", exchange: "KOSDAQ", sector: "Materials", source: "suggestion", aliases: ["엘앤에프", "L&F"] },
  { ticker: "105560.KS", companyName: "KB금융", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["KB", "KB금융", "국민은행"] },
  { ticker: "055550.KS", companyName: "신한지주", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["신한", "신한지주", "신한금융"] },
  { ticker: "086790.KS", companyName: "하나금융지주", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["하나", "하나금융", "하나금융지주"] },
  { ticker: "316140.KS", companyName: "우리금융지주", exchange: "KRX", sector: "Financial Services", source: "suggestion", aliases: ["우리", "우리금융", "우리금융지주"] },
  { ticker: "030200.KS", companyName: "KT", exchange: "KRX", sector: "Communication Services", source: "suggestion", aliases: ["KT", "케이티"] },
  { ticker: "036570.KS", companyName: "엔씨소프트", exchange: "KRX", sector: "Communication Services", source: "suggestion", aliases: ["엔씨", "엔씨소프트", "NCSoft"] },
  { ticker: "259960.KS", companyName: "크래프톤", exchange: "KRX", sector: "Communication Services", source: "suggestion", aliases: ["크래프톤", "Krafton"] },
  { ticker: "251270.KS", companyName: "넷마블", exchange: "KRX", sector: "Communication Services", source: "suggestion", aliases: ["넷마블", "Netmarble"] }
];

const KNOWN_SEARCH_SUGGESTIONS: KnownSearchSuggestion[] = [...US_SEARCH_SUGGESTIONS, ...KOREAN_SEARCH_SUGGESTIONS];

const KOREAN_STOCK_MAP: Record<string, string> = KOREAN_SEARCH_SUGGESTIONS.reduce<Record<string, string>>((acc, item) => {
  [item.companyName, ...(item.aliases ?? [])].forEach((alias) => {
    acc[alias] = item.ticker;
    acc[normalizeSearchText(alias)] = item.ticker;
  });
  return acc;
}, {});

const EXPLORE_SYMBOLS: Record<ExploreCategory, string[]> = {
  "us-large-cap": ["AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META", "AVGO", "LLY", "JPM", "V", "UNH", "XOM"],
  "kr-large-cap": [
    "005930.KS",
    "000660.KS",
    "373220.KS",
    "207940.KS",
    "005380.KS",
    "000270.KS",
    "035420.KS",
    "005490.KS",
    "068270.KS",
    "105560.KS",
    "006400.KS",
    "035720.KS"
  ],
  "tech-ai": ["NVDA", "MSFT", "GOOGL", "META", "AVGO", "AMD", "TSM", "ASML", "AMZN", "PLTR", "CRM", "ORCL"]
};

const exploreCache = new Map<ExploreCategory, { dateKey: string; stocks: ExploreStock[] }>();

/**
 * 사용자 입력 검색 키워드(예: AAPL, 005930, 삼성전자)를
 * 야후 파이낸스 조회용 공식 심볼로 변환합니다.
 */
async function resolveTicker(ticker: string): Promise<string> {
  let clean = ticker.trim().toUpperCase();

  // 한국 상장사 한글명에 대한 티커 매핑
  const mappedTicker = KOREAN_STOCK_MAP[ticker.trim()] || KOREAN_STOCK_MAP[normalizeSearchText(ticker)];
  if (mappedTicker) {
    clean = mappedTicker;
  }

  // 이미 거래소 확장자가 붙어있거나 일반 영문 심볼인 경우 그대로 반환
  if (clean.includes(".") || /^[A-Z]{1,5}$/.test(clean)) {
    return clean;
  }

  try {
    const searchResult = await yf.search(clean);
    if (searchResult.quotes && searchResult.quotes.length > 0) {
      // 주식(EQUITY) 혹은 ETF 종목 중 가장 일치도가 높은 항목 탐색
      const bestMatch = searchResult.quotes.find(
        (q: any) => q.quoteType === "EQUITY" || q.quoteType === "ETF"
      ) as any;
      if (bestMatch && bestMatch.symbol) {
        return bestMatch.symbol as string;
      }
    }
  } catch (error) {
    console.warn(`Ticker search failed for keyword '${clean}', using raw ticker:`, error);
  }

  // 검색 실패 및 6자리 숫자인 경우 한국 코스피 심볼(.KS)로 폴백 처리
  if (/^\d{6}$/.test(clean)) {
    return `${clean}.KS`;
  }

  return clean;
}

function getNumber(val: any): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "number") return val;
  if (typeof val === "object" && typeof val.raw === "number") return val.raw;
  return null;
}

function getString(val: any): string | null {
  if (typeof val === "string" && val.trim()) return val.trim();
  if (val && typeof val === "object" && typeof val.fmt === "string" && val.fmt.trim()) return val.fmt.trim();
  return null;
}

function normalizeYahooRatio(val: any): number | null {
  const value = getNumber(val);
  if (value === null || !Number.isFinite(value) || value < 0) return null;
  return value > 1 && value <= 100 ? value / 100 : value;
}

function getDailyCacheKey() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function toDate(value: any): Date | null {
  if (value instanceof Date) return value;
  if (typeof value === "number") {
    const date = new Date(value < 1000000000000 ? value * 1000 : value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

function toIsoDate(date: Date): string {
  return date.toISOString().split("T")[0];
}

function toIsoDateValue(value: any): string | null {
  const date = toDate(value);
  return date ? toIsoDate(date) : null;
}

function getQuarterLabel(date: Date): string {
  return `${date.getFullYear()} Q${Math.floor(date.getMonth() / 3) + 1}`;
}

function sortYearlySeries(series: YearlyValue[]): YearlyValue[] {
  return [...series].sort((a, b) => a.year - b.year).slice(-5);
}

function sortQuarterlySeries(series: QuarterlyValue[]): QuarterlyValue[] {
  return [...series].sort((a, b) => a.date.localeCompare(b.date)).slice(-20);
}

const ETF_SECTOR_LABELS: Record<string, string> = {
  realestate: "부동산",
  consumer_cyclical: "경기소비재",
  basic_materials: "소재",
  consumer_defensive: "필수소비재",
  technology: "기술",
  communication_services: "커뮤니케이션",
  financial_services: "금융",
  utilities: "유틸리티",
  industrials: "산업재",
  energy: "에너지",
  healthcare: "헬스케어"
};

function parseEtfHoldings(rawHoldings: any): EtfHolding[] {
  if (!Array.isArray(rawHoldings)) return [];

  return rawHoldings
    .map((item): EtfHolding | null => {
      const symbol = getString(item?.symbol);
      const name = getString(item?.holdingName) ?? symbol;
      const weightPercent = normalizeYahooRatio(item?.holdingPercent);

      if (!symbol || !name || weightPercent === null) return null;

      return {
        symbol,
        name,
        weightPercent
      };
    })
    .filter((item): item is EtfHolding => item !== null)
    .sort((left, right) => right.weightPercent - left.weightPercent)
    .slice(0, 10);
}

function parseEtfSectorWeightings(rawWeightings: any): EtfSectorWeight[] {
  if (!Array.isArray(rawWeightings)) return [];

  const weights = new Map<string, number>();

  rawWeightings.forEach((item) => {
    Object.entries(item ?? {}).forEach(([key, rawValue]) => {
      if (key === "maxAge") return;
      const weight = normalizeYahooRatio(rawValue);
      if (weight === null || weight <= 0) return;
      weights.set(key, (weights.get(key) ?? 0) + weight);
    });
  });

  return Array.from(weights.entries())
    .map(([sector, weightPercent]) => ({
      sector: ETF_SECTOR_LABELS[sector] ?? sector.replace(/_/g, " "),
      weightPercent
    }))
    .sort((left, right) => right.weightPercent - left.weightPercent)
    .slice(0, 10);
}

function buildEtfProfile(input: {
  summaryDetail: any;
  fundProfile: any;
  topHoldings: any;
  defaultKeyStatistics: any;
}): EtfProfile {
  const { summaryDetail, fundProfile, topHoldings, defaultKeyStatistics } = input;
  const fees = fundProfile?.feesExpensesInvestment;

  return {
    family: getString(fundProfile?.family),
    category: getString(fundProfile?.categoryName) ?? getString(defaultKeyStatistics?.category),
    legalType: getString(fundProfile?.legalType) ?? getString(defaultKeyStatistics?.legalType),
    totalAssets:
      getNumber(summaryDetail?.totalAssets) ??
      getNumber(defaultKeyStatistics?.totalAssets) ??
      getNumber(fees?.totalNetAssets),
    navPrice: getNumber(summaryDetail?.navPrice),
    expenseRatio:
      normalizeYahooRatio(defaultKeyStatistics?.annualReportExpenseRatio) ??
      normalizeYahooRatio(fees?.annualReportExpenseRatio) ??
      normalizeYahooRatio(fees?.netExpRatio) ??
      normalizeYahooRatio(fees?.grossExpRatio),
    dividendYield:
      normalizeYahooRatio(summaryDetail?.yield) ??
      normalizeYahooRatio(summaryDetail?.trailingAnnualDividendYield) ??
      normalizeYahooRatio(defaultKeyStatistics?.yield),
    ytdReturn: normalizeYahooRatio(summaryDetail?.ytdReturn) ?? normalizeYahooRatio(defaultKeyStatistics?.ytdReturn),
    threeYearAverageReturn: normalizeYahooRatio(defaultKeyStatistics?.threeYearAverageReturn),
    fiveYearAverageReturn: normalizeYahooRatio(defaultKeyStatistics?.fiveYearAverageReturn),
    beta3Year: getNumber(defaultKeyStatistics?.beta3Year),
    annualHoldingsTurnover:
      normalizeYahooRatio(defaultKeyStatistics?.annualHoldingsTurnover) ??
      normalizeYahooRatio(fees?.annualHoldingsTurnover),
    fundInceptionDate: toIsoDateValue(defaultKeyStatistics?.fundInceptionDate),
    averageVolume: getNumber(summaryDetail?.averageVolume10days) ?? getNumber(summaryDetail?.averageDailyVolume10Day),
    bid: getNumber(summaryDetail?.bid),
    ask: getNumber(summaryDetail?.ask),
    stockPosition: normalizeYahooRatio(topHoldings?.stockPosition),
    bondPosition: normalizeYahooRatio(topHoldings?.bondPosition),
    cashPosition: normalizeYahooRatio(topHoldings?.cashPosition),
    otherPosition: normalizeYahooRatio(topHoldings?.otherPosition),
    topHoldings: parseEtfHoldings(topHoldings?.holdings),
    sectorWeightings: parseEtfSectorWeightings(topHoldings?.sectorWeightings)
  };
}

function shouldAttachEtfProfile(assetType: AssetType): boolean {
  return assetType === "etf" || assetType === "fund";
}

export const yahooStockDataProvider: StockDataProvider = {
  metadata: {
    id: "yahoo",
    name: "Yahoo Finance Provider",
    type: "external",
    description: "야후 파이낸스 오픈 API를 이용한 실시간 종목 시세 및 재무 데이터 제공자입니다.",
    attribution: "Yahoo Finance API",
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
    // 메인 홈 화면에 표시할 기본 우량주 리스트
    if (tickers === undefined) {
      tickers = ["META", "AAPL", "TSLA", "005930.KS"];
    }
    if (tickers.length === 0) {
      return [];
    }
    const results = await Promise.all(
      tickers.map((ticker) => this.getStockByTicker(ticker))
    );
    return results.filter((stock): stock is StockData => stock !== null);
  },

  async getStockByTicker(ticker: string): Promise<StockData | null> {
    try {
      const resolved = await resolveTicker(ticker);

      // 1~3 단계 API 병렬 동시 호출
      const [summary, annualDataResult, quarterlyDataResult, chartRes] = await Promise.all([
        yf.quoteSummary(resolved, {
          modules: [
            "price",
            "summaryProfile",
            "financialData",
            "defaultKeyStatistics",
            "summaryDetail",
            "fundProfile",
            "topHoldings"
          ]
        }),
        yf.fundamentalsTimeSeries(resolved, {
          period1: "2021-01-01",
          type: "annual",
          module: "all"
        }).catch((err) => {
          console.warn(`Historical data fetch failed for ${resolved}:`, err);
          return [];
        }),
        yf.fundamentalsTimeSeries(resolved, {
          period1: "2021-01-01",
          type: "quarterly",
          module: "all"
        }).catch((err) => {
          console.warn(`Quarterly data fetch failed for ${resolved}:`, err);
          return [];
        }),
        yf.chart(resolved, {
          period1: "2021-01-01",
          interval: "1mo"
        }).catch((err) => {
          console.warn(`Chart price fetch failed for ${resolved}:`, err);
          return { quotes: [] };
        })
      ]);

      if (!summary || !summary.price) {
        return null;
      }

      const { price, summaryProfile, financialData, defaultKeyStatistics, summaryDetail, fundProfile, topHoldings } = summary;
      const assetType = normalizeAssetType((price as any).quoteType || (price as any).typeDisp);
      const annualData = Array.isArray(annualDataResult) ? annualDataResult : [];
      const quarterlyData = Array.isArray(quarterlyDataResult) ? quarterlyDataResult : [];
      const priceQuotes = chartRes?.quotes || [];

      // 역사적 데이터 매핑 가공
      const revenueHistory: { year: number; value: number | null }[] = [];
      const operatingIncomeHistory: { year: number; value: number | null }[] = [];
      const freeCashFlowHistory: { year: number; value: number | null }[] = [];
      const perHistory: { year: number; value: number | null }[] = [];
      const priceHistory: { date: string; value: number }[] = [];
      const quarterlyRevenueHistory: QuarterlyValue[] = [];
      const quarterlyOperatingIncomeHistory: QuarterlyValue[] = [];
      const quarterlyFreeCashFlowHistory: QuarterlyValue[] = [];
      const quarterlyPerHistory: QuarterlyValue[] = [];

      if (Array.isArray(priceQuotes)) {
        priceQuotes.forEach((q: any) => {
          if (q.date && q.close !== undefined && q.close !== null) {
            priceHistory.push({
              date: new Date(q.date).toISOString().split("T")[0],
              value: Math.round(q.close * 100) / 100
            });
          }
        });
      }

      if (Array.isArray(annualData)) {
        annualData.forEach((item: any) => {
          const itemDate = toDate(item.date);
          if (!itemDate) return;
          const year = itemDate.getFullYear();

          if (item.totalRevenue !== undefined) {
            revenueHistory.push({ year, value: item.totalRevenue });
          }
          if (item.operatingIncome !== undefined) {
            operatingIncomeHistory.push({ year, value: item.operatingIncome });
          }
          if (item.freeCashFlow !== undefined) {
            freeCashFlowHistory.push({ year, value: item.freeCashFlow });
          }

          // 역사적 PER 계산 (주가 / 주당순이익(EPS))
          const sharesOutstanding =
            getNumber(defaultKeyStatistics?.sharesOutstanding) ||
            getNumber(defaultKeyStatistics?.impliedSharesOutstanding);
          if (sharesOutstanding && item.netIncome) {
            const eps = item.netIncome / sharesOutstanding;
            const matchingQuote = priceQuotes.find((q: any) => {
              const qDate = toDate(q.date);
              if (!qDate) return false;
              return (
                qDate.getFullYear() === itemDate.getFullYear() &&
                qDate.getMonth() === itemDate.getMonth()
              );
            });
            const closePrice = matchingQuote?.close || (price.regularMarketPrice ?? 0);
            const perVal = closePrice / eps;
            if (perVal > 0 && perVal < 1000) {
              perHistory.push({ year, value: Math.round(perVal * 10) / 10 });
            }
          }
        });
      }

      if (Array.isArray(quarterlyData)) {
        quarterlyData.forEach((item: any) => {
          const itemDate = toDate(item.date);
          if (!itemDate) return;
          const period = getQuarterLabel(itemDate);
          const date = toIsoDate(itemDate);

          if (item.totalRevenue !== undefined) {
            quarterlyRevenueHistory.push({ period, date, value: item.totalRevenue });
          }
          if (item.operatingIncome !== undefined) {
            quarterlyOperatingIncomeHistory.push({ period, date, value: item.operatingIncome });
          }
          if (item.freeCashFlow !== undefined) {
            quarterlyFreeCashFlowHistory.push({ period, date, value: item.freeCashFlow });
          }

          const quarterlyEps =
            getNumber(item.dilutedEPS) ||
            getNumber(item.basicEPS) ||
            (getNumber(defaultKeyStatistics?.sharesOutstanding) && item.netIncome
              ? item.netIncome / Number(getNumber(defaultKeyStatistics?.sharesOutstanding))
              : null);
          const matchingQuote = priceQuotes.find((q: any) => {
            const qDate = toDate(q.date);
            if (!qDate) return false;
            return qDate.getFullYear() === itemDate.getFullYear() && qDate.getMonth() === itemDate.getMonth();
          });
          const closePrice = matchingQuote?.close || (price.regularMarketPrice ?? 0);

          if (quarterlyEps && closePrice) {
            const perVal = closePrice / (quarterlyEps * 4);
            if (perVal > 0 && perVal < 1000) {
              quarterlyPerHistory.push({ period, date, value: Math.round(perVal * 10) / 10 });
            }
          }
        });
      }

      const marketCap = price.marketCap || 0;

      // 이자보상배율(interestCoverage) 산정
      let interestCoverage: number | null = null;
      if (Array.isArray(annualData)) {
        const latestWithInterest = [...annualData].reverse().find(
          (item: any) =>
            item.operatingIncome !== undefined &&
            item.operatingIncome !== null &&
            item.interestExpense !== undefined &&
            item.interestExpense !== null &&
            item.interestExpense !== 0
        );
        if (latestWithInterest) {
          interestCoverage = (latestWithInterest as any).operatingIncome / (latestWithInterest as any).interestExpense;
        }
      }
      if (interestCoverage !== null) {
        interestCoverage = Math.round(interestCoverage * 10) / 10;
        if (isNaN(interestCoverage) || !isFinite(interestCoverage)) {
          interestCoverage = null;
        }
      }

      // 지표 계산 및 예외처리 정규화
      const totalRevenue = getNumber(financialData?.totalRevenue);
      const freeCashFlow = getNumber(financialData?.freeCashflow);
      const debtToEquityVal = getNumber(financialData?.debtToEquity);
      const trailingPer =
        getNumber(defaultKeyStatistics?.trailingPE) ||
        (defaultKeyStatistics?.trailingEps && price.regularMarketPrice
          ? price.regularMarketPrice / defaultKeyStatistics.trailingEps
          : null) ||
        null;
      const forwardPer = getNumber(defaultKeyStatistics?.forwardPE);

      const metrics = {
        per: trailingPer as number | null,
        forwardPer: forwardPer as number | null,
        pbr: getNumber(defaultKeyStatistics?.priceToBook),
        psr: marketCap && totalRevenue ? marketCap / totalRevenue : null,
        roe: getNumber(financialData?.returnOnEquity),
        operatingMargin: getNumber(financialData?.operatingMargins),
        netMargin: getNumber(financialData?.profitMargins),
        revenueGrowthYoY: getNumber(financialData?.revenueGrowth),
        epsGrowthYoY: getNumber(financialData?.earningsGrowth),
        fcfYield: freeCashFlow && marketCap ? freeCashFlow / marketCap : null,
        debtToEquity: debtToEquityVal !== null ? debtToEquityVal / 100 : null,
        interestCoverage,
        operatingCashFlow: getNumber(financialData?.operatingCashflow),
        freeCashFlow
      };

      const formattedDate = price.regularMarketTime
        ? new Date(price.regularMarketTime).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0];
      const etfProfile = shouldAttachEtfProfile(assetType)
        ? buildEtfProfile({ summaryDetail, fundProfile, topHoldings, defaultKeyStatistics })
        : undefined;

      const stockData: StockData = {
        ticker: price.symbol,
        companyName: getKoreanCompanyName(price.symbol, price.longName || price.shortName || price.symbol),
        exchange: price.exchangeName || price.exchange || "Unknown",
        sector: summaryProfile?.sector || "Unknown",
        industry: summaryProfile?.industry || "Unknown",
        assetType,
        etfProfile,
        currency: price.currency === "KRW" ? "KRW" : "USD",
        price: price.regularMarketPrice ?? 0,
        marketCap,
        dataDate: formattedDate,
        metrics,
        historical: {
          revenue: sortYearlySeries(revenueHistory),
          operatingIncome: sortYearlySeries(operatingIncomeHistory),
          freeCashFlow: sortYearlySeries(freeCashFlowHistory),
          per: sortYearlySeries(perHistory),
          quarterly: {
            revenue: sortQuarterlySeries(quarterlyRevenueHistory),
            operatingIncome: sortQuarterlySeries(quarterlyOperatingIncomeHistory),
            freeCashFlow: sortQuarterlySeries(quarterlyFreeCashFlowHistory),
            per: sortQuarterlySeries(quarterlyPerHistory)
          },
          price: priceHistory
        },
        businessRisks: []
      };

      return stockData;
    } catch (error) {
      console.error(`Error loading stock details from Yahoo Finance for '${ticker}':`, error);
      return null;
    }
  },

  async searchStocks(query: string): Promise<StockSearchResult[]> {
    const clean = query.trim();
    const normalized = clean.toUpperCase();

    if (!clean) {
      return [];
    }

    const suggestions = new Map<string, StockSearchResult>();

    const normalizedCompact = normalizeSearchText(clean);

    KNOWN_SEARCH_SUGGESTIONS.filter((item) => {
      const searchableValues = [
        item.ticker,
        item.companyName,
        item.exchange ?? "",
        item.sector ?? "",
        item.industry ?? "",
        ...(item.aliases ?? [])
      ];
      const haystack = searchableValues.join(" ").toUpperCase();
      const compactHaystack = searchableValues.map(normalizeSearchText).join(" ");
      return haystack.includes(normalized) || compactHaystack.includes(normalizedCompact);
    }).forEach((item) => suggestions.set(item.ticker, item));

    const mappedKoreanTicker = KOREAN_STOCK_MAP[clean] || KOREAN_STOCK_MAP[normalizedCompact];
    if (mappedKoreanTicker) {
      const ticker = mappedKoreanTicker.includes(".") ? mappedKoreanTicker : `${mappedKoreanTicker}.KS`;
      suggestions.set(ticker, {
        ticker,
        companyName: getKoreanCompanyName(ticker, clean),
        exchange: "KRX",
        source: "suggestion"
      });
    }

    if (mappedKoreanTicker || suggestions.size >= 5) {
      return Array.from(suggestions.values()).slice(0, 8);
    }

    try {
      const result = await yf.search(clean);
      const quotes = (result.quotes ?? [])
        .filter((quote: any) => quote.quoteType === "EQUITY" || quote.quoteType === "ETF")
        .slice(0, 8);

      quotes.forEach((quote: any) => {
        const symbol = quote.symbol;
        if (!symbol) return;

        suggestions.set(symbol, {
          ticker: symbol,
          companyName: getKoreanCompanyName(symbol, quote.longname || quote.shortname || symbol),
          exchange: quote.exchange || quote.exchDisp,
          sector: quote.sector,
          industry: quote.industry,
          currency: quote.currency === "KRW" ? "KRW" : "USD",
          source: "provider"
        });
      });
    } catch (error) {
      console.warn(`Stock search failed for '${clean}':`, error);
    }

    if (/^\d{6}$/.test(normalized)) {
      const ticker = `${normalized}.KS`;
      suggestions.set(ticker, {
        ticker,
        companyName: getKoreanCompanyName(ticker, ticker),
        exchange: "KRX",
        source: "suggestion"
      });
    }

    return Array.from(suggestions.values()).slice(0, 8);
  },

  async getExploreStocks(category: ExploreCategory): Promise<ExploreStock[]> {
    const dateKey = getDailyCacheKey();
    const cached = exploreCache.get(category);

    if (cached?.dateKey === dateKey) {
      return cached.stocks;
    }

    const symbols = EXPLORE_SYMBOLS[category];
    const quotes = await Promise.all(
      symbols.map(async (symbol) => {
        try {
          const q = await yf.quote(symbol);
          if (!q) return null;
          return {
            ticker: q.symbol,
            companyName: getKoreanCompanyName(q.symbol, q.longName || q.shortName || q.symbol),
            price: q.regularMarketPrice ?? 0,
            changePercent: q.regularMarketChangePercent ?? 0,
            currency: q.currency === "KRW" ? ("KRW" as const) : ("USD" as const)
          };
        } catch (err) {
          console.warn(`Failed to fetch quote for explore symbol ${symbol}:`, err);
          return null;
        }
      })
    );

    const stocks = quotes
      .filter((q): q is ExploreStock => q !== null)
      .sort((a, b) => b.changePercent - a.changePercent)
      .slice(0, 5);

    exploreCache.set(category, { dateKey, stocks });
    return stocks;
  }
};
