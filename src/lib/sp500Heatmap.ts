import YahooFinance from "yahoo-finance2";
import type { Sp500HeatmapResponse, Sp500HeatmapSector, Sp500HeatmapStock, Sp500UniverseItem } from "@/types/market";

const yf = new YahooFinance({ suppressNotices: ["yahooSurvey", "ripHistorical"] });

const DEFAULT_SP500_CSV_URL =
  "https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv";

const UNIVERSE_TTL_SECONDS = 60 * 60 * 24;
const QUOTE_TTL_SECONDS = 60 * 5;
const QUOTE_CHUNK_SIZE = 70;

const FALLBACK_UNIVERSE: Sp500UniverseItem[] = [
  { symbol: "AAPL", yahooSymbol: "AAPL", name: "Apple Inc.", sector: "Information Technology", industry: "Technology Hardware" },
  { symbol: "MSFT", yahooSymbol: "MSFT", name: "Microsoft", sector: "Information Technology", industry: "Systems Software" },
  { symbol: "NVDA", yahooSymbol: "NVDA", name: "NVIDIA", sector: "Information Technology", industry: "Semiconductors" },
  { symbol: "AVGO", yahooSymbol: "AVGO", name: "Broadcom", sector: "Information Technology", industry: "Semiconductors" },
  { symbol: "ORCL", yahooSymbol: "ORCL", name: "Oracle", sector: "Information Technology", industry: "Software" },
  { symbol: "AMD", yahooSymbol: "AMD", name: "Advanced Micro Devices", sector: "Information Technology", industry: "Semiconductors" },
  { symbol: "GOOGL", yahooSymbol: "GOOGL", name: "Alphabet Class A", sector: "Communication Services", industry: "Interactive Media" },
  { symbol: "GOOG", yahooSymbol: "GOOG", name: "Alphabet Class C", sector: "Communication Services", industry: "Interactive Media" },
  { symbol: "META", yahooSymbol: "META", name: "Meta Platforms", sector: "Communication Services", industry: "Interactive Media" },
  { symbol: "NFLX", yahooSymbol: "NFLX", name: "Netflix", sector: "Communication Services", industry: "Movies & Entertainment" },
  { symbol: "T", yahooSymbol: "T", name: "AT&T", sector: "Communication Services", industry: "Telecom Services" },
  { symbol: "DIS", yahooSymbol: "DIS", name: "Walt Disney", sector: "Communication Services", industry: "Movies & Entertainment" },
  { symbol: "AMZN", yahooSymbol: "AMZN", name: "Amazon", sector: "Consumer Discretionary", industry: "Broadline Retail" },
  { symbol: "TSLA", yahooSymbol: "TSLA", name: "Tesla", sector: "Consumer Discretionary", industry: "Automobiles" },
  { symbol: "HD", yahooSymbol: "HD", name: "Home Depot", sector: "Consumer Discretionary", industry: "Home Improvement Retail" },
  { symbol: "MCD", yahooSymbol: "MCD", name: "McDonald's", sector: "Consumer Discretionary", industry: "Restaurants" },
  { symbol: "NKE", yahooSymbol: "NKE", name: "Nike", sector: "Consumer Discretionary", industry: "Apparel" },
  { symbol: "COST", yahooSymbol: "COST", name: "Costco", sector: "Consumer Staples", industry: "Consumer Staples Retail" },
  { symbol: "WMT", yahooSymbol: "WMT", name: "Walmart", sector: "Consumer Staples", industry: "Consumer Staples Retail" },
  { symbol: "PG", yahooSymbol: "PG", name: "Procter & Gamble", sector: "Consumer Staples", industry: "Household Products" },
  { symbol: "KO", yahooSymbol: "KO", name: "Coca-Cola", sector: "Consumer Staples", industry: "Beverages" },
  { symbol: "PEP", yahooSymbol: "PEP", name: "PepsiCo", sector: "Consumer Staples", industry: "Beverages" },
  { symbol: "LLY", yahooSymbol: "LLY", name: "Eli Lilly", sector: "Health Care", industry: "Pharmaceuticals" },
  { symbol: "UNH", yahooSymbol: "UNH", name: "UnitedHealth", sector: "Health Care", industry: "Managed Health Care" },
  { symbol: "JNJ", yahooSymbol: "JNJ", name: "Johnson & Johnson", sector: "Health Care", industry: "Pharmaceuticals" },
  { symbol: "ABBV", yahooSymbol: "ABBV", name: "AbbVie", sector: "Health Care", industry: "Biotechnology" },
  { symbol: "MRK", yahooSymbol: "MRK", name: "Merck", sector: "Health Care", industry: "Pharmaceuticals" },
  { symbol: "JPM", yahooSymbol: "JPM", name: "JPMorgan Chase", sector: "Financials", industry: "Banks" },
  { symbol: "V", yahooSymbol: "V", name: "Visa", sector: "Financials", industry: "Payments" },
  { symbol: "MA", yahooSymbol: "MA", name: "Mastercard", sector: "Financials", industry: "Payments" },
  { symbol: "BRK.B", yahooSymbol: "BRK-B", name: "Berkshire Hathaway", sector: "Financials", industry: "Multi-Sector Holdings" },
  { symbol: "BAC", yahooSymbol: "BAC", name: "Bank of America", sector: "Financials", industry: "Banks" },
  { symbol: "XOM", yahooSymbol: "XOM", name: "Exxon Mobil", sector: "Energy", industry: "Integrated Oil & Gas" },
  { symbol: "CVX", yahooSymbol: "CVX", name: "Chevron", sector: "Energy", industry: "Integrated Oil & Gas" },
  { symbol: "COP", yahooSymbol: "COP", name: "ConocoPhillips", sector: "Energy", industry: "Oil & Gas Exploration" },
  { symbol: "CAT", yahooSymbol: "CAT", name: "Caterpillar", sector: "Industrials", industry: "Machinery" },
  { symbol: "GE", yahooSymbol: "GE", name: "GE Aerospace", sector: "Industrials", industry: "Aerospace & Defense" },
  { symbol: "RTX", yahooSymbol: "RTX", name: "RTX", sector: "Industrials", industry: "Aerospace & Defense" },
  { symbol: "UNP", yahooSymbol: "UNP", name: "Union Pacific", sector: "Industrials", industry: "Rail Transportation" },
  { symbol: "LIN", yahooSymbol: "LIN", name: "Linde", sector: "Materials", industry: "Industrial Gases" },
  { symbol: "SHW", yahooSymbol: "SHW", name: "Sherwin-Williams", sector: "Materials", industry: "Specialty Chemicals" },
  { symbol: "APD", yahooSymbol: "APD", name: "Air Products", sector: "Materials", industry: "Industrial Gases" },
  { symbol: "AMT", yahooSymbol: "AMT", name: "American Tower", sector: "Real Estate", industry: "Telecom REITs" },
  { symbol: "PLD", yahooSymbol: "PLD", name: "Prologis", sector: "Real Estate", industry: "Industrial REITs" },
  { symbol: "EQIX", yahooSymbol: "EQIX", name: "Equinix", sector: "Real Estate", industry: "Data Center REITs" },
  { symbol: "NEE", yahooSymbol: "NEE", name: "NextEra Energy", sector: "Utilities", industry: "Electric Utilities" },
  { symbol: "SO", yahooSymbol: "SO", name: "Southern Company", sector: "Utilities", industry: "Electric Utilities" },
  { symbol: "DUK", yahooSymbol: "DUK", name: "Duke Energy", sector: "Utilities", industry: "Electric Utilities" }
];

interface UniverseCache {
  expiresAt: number;
  items: Sp500UniverseItem[];
  source: string;
  isFallbackUniverse: boolean;
}

interface HeatmapCache {
  expiresAt: number;
  response: Sp500HeatmapResponse;
}

let universeCache: UniverseCache | null = null;
let heatmapCache: HeatmapCache | null = null;
let heatmapInFlight: Promise<Sp500HeatmapResponse> | null = null;

function createAbortSignal(timeoutMs: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeout)
  };
}

function normalizeSymbolForYahoo(symbol: string) {
  return symbol.trim().toUpperCase().replace(/\./g, "-");
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < csvText.length; index += 1) {
    const char = csvText[index];
    const nextChar = csvText[index + 1];

    if (char === "\"") {
      if (inQuotes && nextChar === "\"") {
        field += "\"";
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && nextChar === "\n") {
        index += 1;
      }
      row.push(field);
      if (row.some((cell) => cell.trim())) {
        rows.push(row);
      }
      row = [];
      field = "";
      continue;
    }

    field += char;
  }

  row.push(field);
  if (row.some((cell) => cell.trim())) {
    rows.push(row);
  }

  return rows;
}

export function parseSp500UniverseCsv(csvText: string): Sp500UniverseItem[] {
  const rows = parseCsvRows(csvText);
  const [header, ...records] = rows;

  if (!header || records.length === 0) {
    return [];
  }

  const headerIndex = new Map(header.map((column, index) => [column.trim(), index]));
  const symbolIndex = headerIndex.get("Symbol");
  const nameIndex = headerIndex.get("Security");
  const sectorIndex = headerIndex.get("GICS Sector");
  const industryIndex = headerIndex.get("GICS Sub-Industry");

  if (symbolIndex === undefined || nameIndex === undefined || sectorIndex === undefined || industryIndex === undefined) {
    return [];
  }

  const seen = new Set<string>();

  return records
    .map((record): Sp500UniverseItem | null => {
      const symbol = record[symbolIndex]?.trim().toUpperCase();
      const name = record[nameIndex]?.trim();
      const sector = record[sectorIndex]?.trim();
      const industry = record[industryIndex]?.trim();

      if (!symbol || !name || !sector || !industry || seen.has(symbol)) {
        return null;
      }

      seen.add(symbol);

      return {
        symbol,
        yahooSymbol: normalizeSymbolForYahoo(symbol),
        name,
        sector,
        industry
      };
    })
    .filter((item): item is Sp500UniverseItem => item !== null);
}

async function fetchUniverse(refresh = false): Promise<UniverseCache> {
  const now = Date.now();
  if (!refresh && universeCache && universeCache.expiresAt > now) {
    return universeCache;
  }

  const source = process.env.SP500_UNIVERSE_CSV_URL || DEFAULT_SP500_CSV_URL;
  const abort = createAbortSignal(12000);

  try {
    const response = await fetch(source, {
      cache: "no-store",
      signal: abort.signal,
      headers: {
        "user-agent": "jusic-sp500-heatmap/1.0"
      }
    });

    if (!response.ok) {
      throw new Error(`S&P500 universe fetch failed with ${response.status}`);
    }

    const csvText = await response.text();
    const items = parseSp500UniverseCsv(csvText);

    if (items.length < 400) {
      throw new Error(`S&P500 universe is too small: ${items.length}`);
    }

    universeCache = {
      expiresAt: now + UNIVERSE_TTL_SECONDS * 1000,
      items,
      source,
      isFallbackUniverse: false
    };
  } catch (error) {
    console.warn("Falling back to bundled S&P500 sample universe:", error);
    universeCache = {
      expiresAt: now + 60 * 60 * 1000,
      items: FALLBACK_UNIVERSE,
      source: "bundled fallback universe",
      isFallbackUniverse: true
    };
  } finally {
    abort.clear();
  }

  return universeCache;
}

function chunkArray<T>(items: T[], chunkSize: number) {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
}

function toNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toIsoDateTime(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === "number") {
    const date = new Date(value < 1000000000000 ? value * 1000 : value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

function isQuoteRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

async function fetchQuoteChunk(symbols: string[]): Promise<Record<string, unknown>[]> {
  try {
    const result = await yf.quote(symbols, {
      fields: [
        "symbol",
        "shortName",
        "longName",
        "regularMarketPrice",
        "regularMarketChange",
        "regularMarketChangePercent",
        "regularMarketVolume",
        "regularMarketTime",
        "marketCap",
        "marketState"
      ],
      return: "array"
    });

    const resultItems: unknown[] = Array.isArray(result) ? result : [];
    return resultItems.filter(isQuoteRecord);
  } catch (chunkError) {
    console.warn(`S&P500 quote chunk failed (${symbols.length} symbols):`, chunkError);
    const settled = await Promise.allSettled(
      symbols.map((symbol) =>
        yf.quote(symbol, {
          fields: [
            "symbol",
            "shortName",
            "longName",
            "regularMarketPrice",
            "regularMarketChange",
            "regularMarketChangePercent",
            "regularMarketVolume",
            "regularMarketTime",
            "marketCap",
            "marketState"
          ]
        })
      )
    );

    const settledItems: unknown[] = settled.map((result) => (result.status === "fulfilled" ? result.value : null));
    return settledItems.filter(isQuoteRecord);
  }
}

function buildStockFromQuote(item: Sp500UniverseItem, quote: Record<string, unknown>): Sp500HeatmapStock | null {
  const price = toNumber(quote.regularMarketPrice);
  const change = toNumber(quote.regularMarketChange);
  const changePercent = toNumber(quote.regularMarketChangePercent);
  const marketCap = toNumber(quote.marketCap);

  if (price === null || changePercent === null || marketCap === null || marketCap <= 0) {
    return null;
  }

  return {
    symbol: item.symbol,
    yahooSymbol: item.yahooSymbol,
    name: typeof quote.longName === "string" ? quote.longName : typeof quote.shortName === "string" ? quote.shortName : item.name,
    sector: item.sector,
    industry: item.industry,
    price,
    change: change ?? 0,
    changePercent,
    marketCap,
    volume: toNumber(quote.regularMarketVolume),
    marketState: typeof quote.marketState === "string" ? quote.marketState : null,
    dataTime: toIsoDateTime(quote.regularMarketTime)
  };
}

function buildSectors(stocks: Sp500HeatmapStock[]): Sp500HeatmapSector[] {
  const sectorMap = new Map<string, Sp500HeatmapStock[]>();

  stocks.forEach((stock) => {
    const sectorStocks = sectorMap.get(stock.sector) ?? [];
    sectorStocks.push(stock);
    sectorMap.set(stock.sector, sectorStocks);
  });

  return Array.from(sectorMap.entries())
    .map(([sector, sectorStocks]) => {
      const marketCap = sectorStocks.reduce((sum, stock) => sum + stock.marketCap, 0);
      const weightedChange =
        marketCap > 0
          ? sectorStocks.reduce((sum, stock) => sum + stock.changePercent * stock.marketCap, 0) / marketCap
          : 0;

      return {
        sector,
        marketCap,
        changePercent: weightedChange,
        count: sectorStocks.length,
        advancingCount: sectorStocks.filter((stock) => stock.changePercent > 0).length,
        decliningCount: sectorStocks.filter((stock) => stock.changePercent < 0).length,
        stocks: sectorStocks.sort((left, right) => right.marketCap - left.marketCap)
      };
    })
    .sort((left, right) => right.marketCap - left.marketCap);
}

async function buildSp500Heatmap(options: { refresh?: boolean; limit?: number } = {}): Promise<Sp500HeatmapResponse> {
  const now = Date.now();

  const universe = await fetchUniverse(options.refresh);
  const universeItems = options.limit ? universe.items.slice(0, options.limit) : universe.items;
  const quoteBySymbol = new Map<string, Record<string, unknown>>();

  const chunks = chunkArray(
    universeItems.map((item) => item.yahooSymbol),
    QUOTE_CHUNK_SIZE
  );

  for (const chunk of chunks) {
    const quotes = await fetchQuoteChunk(chunk);
    quotes.forEach((quote) => {
      const symbol = quote.symbol;
      if (typeof symbol === "string") {
        quoteBySymbol.set(symbol.toUpperCase(), quote);
      }
    });
  }

  const stocks: Sp500HeatmapStock[] = [];
  const failedSymbols: string[] = [];

  universeItems.forEach((item) => {
    const quote = quoteBySymbol.get(item.yahooSymbol);
    if (!quote) {
      failedSymbols.push(item.symbol);
      return;
    }

    const stock = buildStockFromQuote(item, quote);
    if (!stock) {
      failedSymbols.push(item.symbol);
      return;
    }

    stocks.push(stock);
  });

  const generatedAt = new Date(now).toISOString();
  const response: Sp500HeatmapResponse = {
    generatedAt,
    source: universe.source,
    isFallbackUniverse: universe.isFallbackUniverse,
    universeCount: universeItems.length,
    quoteCount: stocks.length,
    excludedCount: universeItems.length - stocks.length,
    failedSymbols,
    cache: {
      universeTtlSeconds: universe.isFallbackUniverse ? 60 * 60 : UNIVERSE_TTL_SECONDS,
      quoteTtlSeconds: QUOTE_TTL_SECONDS,
      universeExpiresAt: new Date(universe.expiresAt).toISOString(),
      quotesExpiresAt: new Date(now + QUOTE_TTL_SECONDS * 1000).toISOString()
    },
    sectors: buildSectors(stocks)
  };

  if (!options.limit) {
    heatmapCache = {
      expiresAt: now + QUOTE_TTL_SECONDS * 1000,
      response
    };
  }

  return response;
}

export async function getSp500Heatmap(options: { refresh?: boolean; limit?: number } = {}): Promise<Sp500HeatmapResponse> {
  const now = Date.now();
  const canUseHeatmapCache = !options.refresh && !options.limit;

  if (canUseHeatmapCache && heatmapCache && heatmapCache.expiresAt > now) {
    return heatmapCache.response;
  }

  if (canUseHeatmapCache && heatmapInFlight) {
    return heatmapInFlight;
  }

  const request = buildSp500Heatmap(options);

  if (canUseHeatmapCache) {
    heatmapInFlight = request;
  }

  try {
    return await request;
  } finally {
    if (heatmapInFlight === request) {
      heatmapInFlight = null;
    }
  }
}
