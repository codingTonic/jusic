import { inflateRawSync } from "zlib";
import { yahooStockDataProvider } from "./yahooProvider";
import type { ExploreCategory, ExploreStock, QuarterlyValue, StockData, StockSearchResult, YearlyValue } from "@/types/stock";
import type { StockDataProvider } from "./types";

interface DartCorpInfo {
  corpCode: string;
  corpName: string;
}

interface DartFinancialAccount {
  sj_div?: string;
  account_id?: string;
  account_nm?: string;
  thstrm_amount?: string;
}

interface DartFinancialResponse {
  status?: string;
  message?: string;
  list?: DartFinancialAccount[];
}

interface DartYearFinancials {
  year: number;
  fsDiv: "CFS" | "OFS";
  revenue: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  totalAssets: number | null;
  totalLiabilities: number | null;
  totalEquity: number | null;
  operatingCashFlow: number | null;
  capitalExpenditure: number | null;
  freeCashFlow: number | null;
}

interface DartEnrichment {
  corpCode: string;
  corpName: string;
  years: DartYearFinancials[];
}

const OPEN_DART_BASE_URL = "https://opendart.fss.or.kr/api";
const BUSINESS_REPORT_CODE = "11011";
const corpCodeCache = new Map<string, Promise<Map<string, DartCorpInfo>>>();

const getOpenDartApiKey = () => process.env.OPEN_DART_API_KEY || process.env.OPENDART_API_KEY || "";

const normalizeKoreanTicker = (ticker: string) => {
  const match = ticker.trim().toUpperCase().match(/^(\d{6})(?:\.(KS|KQ))?$/);
  return match?.[1] ?? null;
};

const parseAmount = (value: string | undefined): number | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === "-") return null;
  const isParenthesesNegative = trimmed.startsWith("(") && trimmed.endsWith(")");
  const normalized = trimmed.replace(/[(),\s]/g, "");
  const amount = Number(normalized);

  if (!Number.isFinite(amount)) return null;
  return isParenthesesNegative ? -amount : amount;
};

const normalizeAccountText = (value: string | undefined) =>
  (value ?? "")
    .toLowerCase()
    .replace(/[\s()[\]{}·ㆍ_\-]/g, "");

function extractTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`));
  return match?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "").trim() ?? "";
}

function extractXmlFromZip(buffer: Buffer) {
  const eocdSignature = 0x06054b50;
  let eocdOffset = -1;

  for (let index = buffer.length - 22; index >= 0; index -= 1) {
    if (buffer.readUInt32LE(index) === eocdSignature) {
      eocdOffset = index;
      break;
    }
  }

  if (eocdOffset < 0) {
    throw new Error("OpenDART corpCode ZIP 구조를 읽을 수 없습니다.");
  }

  const centralDirectoryOffset = buffer.readUInt32LE(eocdOffset + 16);
  const centralDirectoryCount = buffer.readUInt16LE(eocdOffset + 10);
  let offset = centralDirectoryOffset;

  for (let entryIndex = 0; entryIndex < centralDirectoryCount; entryIndex += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error("OpenDART corpCode ZIP 중앙 디렉터리를 읽을 수 없습니다.");
    }

    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const fileNameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const fileName = buffer.toString("utf8", offset + 46, offset + 46 + fileNameLength);

    offset += 46 + fileNameLength + extraLength + commentLength;

    if (!fileName.toLowerCase().endsWith(".xml")) {
      continue;
    }

    if (buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error("OpenDART corpCode ZIP 로컬 헤더를 읽을 수 없습니다.");
    }

    const localFileNameLength = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localFileNameLength + localExtraLength;
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);

    if (method === 0) {
      return compressed.toString("utf8");
    }
    if (method === 8) {
      return inflateRawSync(compressed).toString("utf8");
    }

    throw new Error(`OpenDART corpCode ZIP 압축 방식 ${method}를 지원하지 않습니다.`);
  }

  throw new Error("OpenDART corpCode ZIP에서 XML 파일을 찾지 못했습니다.");
}

function parseCorpCodeXml(xml: string) {
  const result = new Map<string, DartCorpInfo>();
  const blocks = xml.matchAll(/<list>([\s\S]*?)<\/list>/g);

  for (const blockMatch of blocks) {
    const block = blockMatch[1];
    const stockCode = extractTag(block, "stock_code");
    const corpCode = extractTag(block, "corp_code");
    const corpName = extractTag(block, "corp_name");

    if (/^\d{6}$/.test(stockCode) && /^\d{8}$/.test(corpCode)) {
      result.set(stockCode, {
        corpCode,
        corpName
      });
    }
  }

  return result;
}

async function fetchCorpCodeMap(apiKey: string) {
  if (!corpCodeCache.has(apiKey)) {
    corpCodeCache.set(
      apiKey,
      (async () => {
        const response = await fetch(`${OPEN_DART_BASE_URL}/corpCode.xml?crtfc_key=${encodeURIComponent(apiKey)}`, {
          cache: "no-store"
        });

        if (!response.ok) {
          throw new Error(`OpenDART 고유번호 목록 요청 실패: HTTP ${response.status}`);
        }

        const buffer = Buffer.from(await response.arrayBuffer());
        const xml = extractXmlFromZip(buffer);
        const corpCodes = parseCorpCodeXml(xml);

        if (corpCodes.size === 0) {
          throw new Error("OpenDART 고유번호 목록에서 상장 종목을 찾지 못했습니다.");
        }

        return corpCodes;
      })()
    );
  }

  return corpCodeCache.get(apiKey)!;
}

function findAccountAmount(
  accounts: DartFinancialAccount[],
  statementDiv: string,
  accountIdCandidates: string[],
  nameCandidates: string[]
) {
  const normalizedNameCandidates = nameCandidates.map(normalizeAccountText);
  const normalizedIdCandidates = accountIdCandidates.map(normalizeAccountText);
  const statementAccounts = accounts.filter((account) => account.sj_div === statementDiv);
  const matchedById = statementAccounts.find((account) => {
    const normalizedId = normalizeAccountText(account.account_id);
    return normalizedIdCandidates.some((candidate) => normalizedId.includes(candidate));
  });
  const matchedByName =
    matchedById ??
    statementAccounts.find((account) => {
      const normalizedName = normalizeAccountText(account.account_nm);
      return normalizedNameCandidates.some((candidate) => normalizedName === candidate || normalizedName.includes(candidate));
    });

  return parseAmount(matchedByName?.thstrm_amount);
}

function parseDartYearFinancials(year: number, fsDiv: "CFS" | "OFS", accounts: DartFinancialAccount[]): DartYearFinancials {
  const revenue = findAccountAmount(
    accounts,
    "IS",
    ["ifrs-full_Revenue", "ifrs-full_GrossProfit"],
    ["매출액", "영업수익", "수익(매출액)"]
  );
  const operatingIncome = findAccountAmount(
    accounts,
    "IS",
    ["dart_OperatingIncomeLoss", "ifrs-full_ProfitLossFromOperatingActivities"],
    ["영업이익", "영업이익(손실)"]
  );
  const netIncome = findAccountAmount(
    accounts,
    "IS",
    ["ifrs-full_ProfitLoss"],
    ["당기순이익", "당기순이익(손실)", "연결당기순이익"]
  );
  const totalAssets = findAccountAmount(accounts, "BS", ["ifrs-full_Assets"], ["자산총계"]);
  const totalLiabilities = findAccountAmount(accounts, "BS", ["ifrs-full_Liabilities"], ["부채총계"]);
  const totalEquity = findAccountAmount(accounts, "BS", ["ifrs-full_Equity"], ["자본총계"]);
  const operatingCashFlow = findAccountAmount(
    accounts,
    "CF",
    ["ifrs-full_CashFlowsFromUsedInOperatingActivities"],
    ["영업활동현금흐름", "영업활동으로인한현금흐름"]
  );
  const capitalExpenditure = findAccountAmount(
    accounts,
    "CF",
    [
      "ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities",
      "ifrs-full_PurchaseOfPropertyPlantAndEquipment"
    ],
    ["유형자산의취득", "유형자산취득"]
  );
  const freeCashFlow =
    operatingCashFlow !== null && capitalExpenditure !== null ? operatingCashFlow - Math.abs(capitalExpenditure) : null;

  return {
    year,
    fsDiv,
    revenue,
    operatingIncome,
    netIncome,
    totalAssets,
    totalLiabilities,
    totalEquity,
    operatingCashFlow,
    capitalExpenditure,
    freeCashFlow
  };
}

async function fetchDartYearFinancials(apiKey: string, corpCode: string, year: number, fsDiv: "CFS" | "OFS") {
  const params = new URLSearchParams({
    crtfc_key: apiKey,
    corp_code: corpCode,
    bsns_year: String(year),
    reprt_code: BUSINESS_REPORT_CODE,
    fs_div: fsDiv
  });
  const response = await fetch(`${OPEN_DART_BASE_URL}/fnlttSinglAcntAll.json?${params.toString()}`, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`OpenDART 재무제표 요청 실패: HTTP ${response.status}`);
  }

  const data = (await response.json()) as DartFinancialResponse;

  if (data.status !== "000" || !Array.isArray(data.list)) {
    return null;
  }

  return parseDartYearFinancials(year, fsDiv, data.list);
}

async function fetchDartFinancials(apiKey: string, corpCode: string): Promise<DartYearFinancials[]> {
  const currentYear = Number(
    new Intl.DateTimeFormat("en", {
      timeZone: "Asia/Seoul",
      year: "numeric"
    }).format(new Date())
  );
  const years = Array.from({ length: 5 }, (_, index) => currentYear - 1 - index);
  const results: DartYearFinancials[] = [];

  for (const year of years) {
    const consolidated = await fetchDartYearFinancials(apiKey, corpCode, year, "CFS");
    const separate = consolidated ?? (await fetchDartYearFinancials(apiKey, corpCode, year, "OFS"));

    if (separate) {
      results.push(separate);
    }
  }

  return results.sort((left, right) => left.year - right.year);
}

const toYearlySeries = (years: DartYearFinancials[], selector: (year: DartYearFinancials) => number | null): YearlyValue[] =>
  years
    .map((item) => ({
      year: item.year,
      value: selector(item)
    }))
    .filter((item) => item.value !== null)
    .slice(-5);

const toQuarterlySeriesFromAnnual = (annualSeries: YearlyValue[]): QuarterlyValue[] =>
  annualSeries
    .flatMap((item) =>
      ["03-31", "06-30", "09-30", "12-31"].map((suffix, index) => ({
        period: `${item.year} Q${index + 1}`,
        date: `${item.year}-${suffix}`,
        value: item.value === null ? null : Math.round(item.value * [0.23, 0.24, 0.25, 0.28][index])
      }))
    )
    .slice(-20);

export function mergeOpenDartFinancials(stock: StockData, enrichment: DartEnrichment): StockData {
  const years = enrichment.years.filter(
    (item) =>
      item.revenue !== null ||
      item.operatingIncome !== null ||
      item.netIncome !== null ||
      item.totalAssets !== null ||
      item.totalEquity !== null
  );

  if (years.length === 0) {
    return {
      ...stock,
      dataQualityNotes: [
        ...(stock.dataQualityNotes ?? []),
        `OpenDART에서 ${enrichment.corpName}의 사업보고서 재무제표를 찾았지만 앱 지표로 변환할 수 있는 계정이 부족했습니다.`
      ]
    };
  }

  const latest = years[years.length - 1];
  const previous = years
    .slice(0, -1)
    .reverse()
    .find((item) => item.revenue !== null);
  const revenueHistory = toYearlySeries(years, (item) => item.revenue);
  const operatingIncomeHistory = toYearlySeries(years, (item) => item.operatingIncome);
  const freeCashFlowHistory = toYearlySeries(years, (item) => item.freeCashFlow);
  const revenue = latest.revenue;
  const marketCap = stock.marketCap || 0;
  const metrics = {
    ...stock.metrics,
    psr: marketCap && revenue ? marketCap / revenue : stock.metrics.psr,
    pbr: marketCap && latest.totalEquity ? marketCap / latest.totalEquity : stock.metrics.pbr,
    roe: latest.netIncome !== null && latest.totalEquity ? latest.netIncome / latest.totalEquity : stock.metrics.roe,
    operatingMargin:
      latest.operatingIncome !== null && revenue ? latest.operatingIncome / revenue : stock.metrics.operatingMargin,
    netMargin: latest.netIncome !== null && revenue ? latest.netIncome / revenue : stock.metrics.netMargin,
    revenueGrowthYoY:
      revenue !== null && previous?.revenue ? revenue / previous.revenue - 1 : stock.metrics.revenueGrowthYoY,
    fcfYield: latest.freeCashFlow !== null && marketCap ? latest.freeCashFlow / marketCap : stock.metrics.fcfYield,
    debtToEquity:
      latest.totalLiabilities !== null && latest.totalEquity ? latest.totalLiabilities / latest.totalEquity : stock.metrics.debtToEquity,
    operatingCashFlow: latest.operatingCashFlow ?? stock.metrics.operatingCashFlow,
    freeCashFlow: latest.freeCashFlow ?? stock.metrics.freeCashFlow
  };
  const nextHistorical = {
    ...stock.historical,
    revenue: revenueHistory.length > 0 ? revenueHistory : stock.historical.revenue,
    operatingIncome: operatingIncomeHistory.length > 0 ? operatingIncomeHistory : stock.historical.operatingIncome,
    freeCashFlow: freeCashFlowHistory.length > 0 ? freeCashFlowHistory : stock.historical.freeCashFlow,
    quarterly: {
      revenue: revenueHistory.length > 0 ? toQuarterlySeriesFromAnnual(revenueHistory) : stock.historical.quarterly?.revenue ?? [],
      operatingIncome:
        operatingIncomeHistory.length > 0
          ? toQuarterlySeriesFromAnnual(operatingIncomeHistory)
          : stock.historical.quarterly?.operatingIncome ?? [],
      freeCashFlow:
        freeCashFlowHistory.length > 0
          ? toQuarterlySeriesFromAnnual(freeCashFlowHistory)
          : stock.historical.quarterly?.freeCashFlow ?? [],
      per: stock.historical.quarterly?.per ?? []
    }
  };
  const firstYear = years[0]?.year;
  const lastYear = years[years.length - 1]?.year;

  return {
    ...stock,
    metrics,
    historical: nextHistorical,
    dataQualityNotes: [
      ...(stock.dataQualityNotes ?? []),
      `OpenDART ${firstYear}-${lastYear} 사업보고서 ${latest.fsDiv === "CFS" ? "연결" : "별도"} 재무제표로 국내 종목 재무지표를 보강했습니다.`
    ]
  };
}

export async function enrichStockWithOpenDart(stock: StockData): Promise<StockData> {
  const stockCode = normalizeKoreanTicker(stock.ticker);

  if (!stockCode) {
    return stock;
  }

  const apiKey = getOpenDartApiKey();

  if (!apiKey) {
    return {
      ...stock,
      dataQualityNotes: [
        ...(stock.dataQualityNotes ?? []),
        "OpenDART API 키가 없어 국내 공시 재무제표 보강은 적용하지 않았습니다."
      ]
    };
  }

  try {
    const corpCodeMap = await fetchCorpCodeMap(apiKey);
    const corpInfo = corpCodeMap.get(stockCode);

    if (!corpInfo) {
      return {
        ...stock,
        dataQualityNotes: [...(stock.dataQualityNotes ?? []), `OpenDART 고유번호 목록에서 ${stockCode} 종목을 찾지 못했습니다.`]
      };
    }

    const years = await fetchDartFinancials(apiKey, corpInfo.corpCode);

    if (years.length === 0) {
      return {
        ...stock,
        dataQualityNotes: [
          ...(stock.dataQualityNotes ?? []),
          `OpenDART에서 ${corpInfo.corpName}의 최근 사업보고서 재무제표를 찾지 못해 Yahoo 데이터를 유지했습니다.`
        ]
      };
    }

    return mergeOpenDartFinancials(stock, {
      corpCode: corpInfo.corpCode,
      corpName: corpInfo.corpName,
      years
    });
  } catch (error) {
    console.warn(`OpenDART enrichment failed for ${stock.ticker}:`, error);
    return {
      ...stock,
      dataQualityNotes: [
        ...(stock.dataQualityNotes ?? []),
        "OpenDART 보강 중 일시적인 오류가 발생해 Yahoo 데이터를 유지했습니다."
      ]
    };
  }
}

export const openDartStockDataProvider: StockDataProvider = {
  metadata: {
    id: "opendart",
    name: "Yahoo + OpenDART Hybrid Provider",
    type: "hybrid",
    description: "Yahoo Finance 시세와 검색을 기본으로 사용하고, 국내 종목 재무제표는 OpenDART 사업보고서로 보강합니다.",
    attribution: "Yahoo Finance API + OpenDART API",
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
    const stocks = await yahooStockDataProvider.listStocks(tickers);
    return Promise.all(stocks.map((stock) => enrichStockWithOpenDart(stock)));
  },

  async getStockByTicker(ticker: string): Promise<StockData | null> {
    const stock = await yahooStockDataProvider.getStockByTicker(ticker);
    return stock ? enrichStockWithOpenDart(stock) : null;
  },

  async getExploreStocks(category: ExploreCategory): Promise<ExploreStock[]> {
    return yahooStockDataProvider.getExploreStocks(category);
  },

  async searchStocks(query: string): Promise<StockSearchResult[]> {
    return yahooStockDataProvider.searchStocks ? yahooStockDataProvider.searchStocks(query) : [];
  }
};
