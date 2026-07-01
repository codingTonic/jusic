import type { CurrencyCode } from "@/types/stock";
import type { PortfolioHolding } from "@/types/portfolio";

const CSV_COLUMNS = ["ticker", "quantity", "averageBuyPrice", "currency", "averageFxRate", "memo"] as const;

const columnAliases: Record<string, (typeof CSV_COLUMNS)[number]> = {
  ticker: "ticker",
  symbol: "ticker",
  "종목": "ticker",
  "종목코드": "ticker",
  quantity: "quantity",
  qty: "quantity",
  "수량": "quantity",
  averagebuyprice: "averageBuyPrice",
  avgbuyprice: "averageBuyPrice",
  averageprice: "averageBuyPrice",
  "평균매수가": "averageBuyPrice",
  "매수가": "averageBuyPrice",
  currency: "currency",
  "통화": "currency",
  averagefxrate: "averageFxRate",
  avgfxrate: "averageFxRate",
  fxrate: "averageFxRate",
  "평균매수환율": "averageFxRate",
  "매수환율": "averageFxRate",
  memo: "memo",
  note: "memo",
  "메모": "memo"
};

export interface PortfolioCsvImportResult {
  holdings: PortfolioHolding[];
  skippedRows: number;
  errors: string[];
}

interface PortfolioCsvParseOptions {
  now?: string;
  createId?: () => string;
}

const normalizeHeader = (value: string) => value.trim().replace(/[\s_-]/g, "").toLowerCase();

const normalizeTicker = (value: string) => value.trim().toUpperCase();

const isCurrencyCode = (value: string): value is CurrencyCode => value === "USD" || value === "KRW";

const createHoldingId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `holding-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const parsePositiveNumber = (value: string) => {
  const parsed = Number(value.replaceAll(",", "").trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const parseOptionalPositiveNumber = (value: string) => {
  if (!value.trim()) return null;
  return parsePositiveNumber(value);
};

const escapeCsvCell = (value: string | number | null | undefined) => {
  const text = value === null || typeof value === "undefined" ? "" : String(value);

  if (/[",\n\r]/.test(text)) {
    return `"${text.replaceAll("\"", "\"\"")}"`;
  }

  return text;
};

const parseCsvRows = (csvText: string) => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let isQuoted = false;

  for (let index = 0; index < csvText.length; index += 1) {
    const character = csvText[index];
    const nextCharacter = csvText[index + 1];

    if (character === "\"") {
      if (isQuoted && nextCharacter === "\"") {
        cell += "\"";
        index += 1;
      } else {
        isQuoted = !isQuoted;
      }
      continue;
    }

    if (character === "," && !isQuoted) {
      row.push(cell);
      cell = "";
      continue;
    }

    if ((character === "\n" || character === "\r") && !isQuoted) {
      if (character === "\r" && nextCharacter === "\n") {
        index += 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }

    cell += character;
  }

  row.push(cell);
  rows.push(row);

  return rows.filter((cells) => cells.some((value) => value.trim()));
};

export function exportPortfolioHoldingsToCsv(holdings: PortfolioHolding[]) {
  const header = CSV_COLUMNS.join(",");
  const body = holdings.map((holding) =>
    [
      holding.ticker,
      holding.quantity,
      holding.averageBuyPrice,
      holding.currency,
      holding.averageFxRate ?? "",
      holding.memo
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [header, ...body].join("\n");
}

export function parsePortfolioHoldingsCsv(csvText: string, options: PortfolioCsvParseOptions = {}): PortfolioCsvImportResult {
  const now = options.now ?? new Date().toISOString();
  const createId = options.createId ?? createHoldingId;
  const rows = parseCsvRows(csvText.replace(/^\uFEFF/, ""));
  const errors: string[] = [];

  if (rows.length < 2) {
    return {
      holdings: [],
      skippedRows: rows.length === 0 ? 0 : Math.max(rows.length - 1, 0),
      errors: ["CSV에 가져올 보유 종목 행이 없습니다."]
    };
  }

  const headerMap = new Map<(typeof CSV_COLUMNS)[number], number>();

  rows[0].forEach((header, index) => {
    const mappedColumn = columnAliases[normalizeHeader(header)];
    if (mappedColumn && !headerMap.has(mappedColumn)) {
      headerMap.set(mappedColumn, index);
    }
  });

  const requiredColumns: Array<(typeof CSV_COLUMNS)[number]> = ["ticker", "quantity", "averageBuyPrice", "currency"];
  const missingColumns = requiredColumns.filter((column) => !headerMap.has(column));

  if (missingColumns.length > 0) {
    return {
      holdings: [],
      skippedRows: rows.length - 1,
      errors: [`필수 컬럼이 없습니다: ${missingColumns.join(", ")}`]
    };
  }

  const holdings = rows
    .slice(1)
    .map((row, rowIndex): PortfolioHolding | null => {
      const lineNumber = rowIndex + 2;
      const getValue = (column: (typeof CSV_COLUMNS)[number]) => row[headerMap.get(column) ?? -1]?.trim() ?? "";
      const ticker = normalizeTicker(getValue("ticker"));
      const quantity = parsePositiveNumber(getValue("quantity"));
      const averageBuyPrice = parsePositiveNumber(getValue("averageBuyPrice"));
      const currency = getValue("currency").toUpperCase();
      const averageFxRate = parseOptionalPositiveNumber(getValue("averageFxRate"));
      const memo = getValue("memo");

      if (!ticker) {
        errors.push(`${lineNumber}행: 종목 코드가 비어 있습니다.`);
        return null;
      }
      if (!quantity) {
        errors.push(`${lineNumber}행: 보유 수량은 0보다 큰 숫자여야 합니다.`);
        return null;
      }
      if (!averageBuyPrice) {
        errors.push(`${lineNumber}행: 평균 매수가는 0보다 큰 숫자여야 합니다.`);
        return null;
      }
      if (!isCurrencyCode(currency)) {
        errors.push(`${lineNumber}행: 통화는 USD 또는 KRW만 지원합니다.`);
        return null;
      }

      return {
        id: createId(),
        ticker,
        quantity,
        averageBuyPrice,
        currency,
        averageFxRate: currency === "USD" ? averageFxRate : null,
        memo,
        createdAt: now,
        updatedAt: now
      };
    })
    .filter((holding): holding is PortfolioHolding => holding !== null);

  return {
    holdings,
    skippedRows: rows.length - 1 - holdings.length,
    errors: errors.slice(0, 6)
  };
}
