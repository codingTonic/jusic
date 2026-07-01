import { NextResponse } from "next/server";
import { getTossInvestClient, normalizeTossInvestAccountSeq, TossInvestApiError } from "@/data/providers/tossInvestClient";
import type { TossInvestAccount, TossInvestHoldingItem, TossInvestStockInfo } from "@/data/providers/tossInvestClient";
import type { CurrencyCode } from "@/types/stock";

export const dynamic = "force-dynamic";

function parseDecimal(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isCurrencyCode(value: unknown): value is CurrencyCode {
  return value === "USD" || value === "KRW";
}

function normalizeSymbol(value: string) {
  return value.trim().toUpperCase();
}

function toAppTicker(item: TossInvestHoldingItem, stockInfo?: TossInvestStockInfo) {
  const symbol = normalizeSymbol(item.symbol);

  if (item.marketCountry === "KR" || item.currency === "KRW") {
    const market = stockInfo?.market?.toUpperCase() ?? "";

    if (market.includes("KOSDAQ")) {
      return `${symbol}.KQ`;
    }
    if (/^\d{6}$/.test(symbol)) {
      return `${symbol}.KS`;
    }
  }

  return symbol;
}

function normalizeHolding(item: TossInvestHoldingItem, stockInfo?: TossInvestStockInfo) {
  const quantity = parseDecimal(item.quantity);
  const averageBuyPrice = parseDecimal(item.averagePurchasePrice);
  const lastPrice = parseDecimal(item.lastPrice);
  const marketValue = parseDecimal(item.marketValue?.amount);
  const profitLossRate = parseDecimal(item.profitLoss?.rate);
  const currency = isCurrencyCode(item.currency) ? item.currency : null;

  if (!item.symbol || !currency || quantity === null || quantity <= 0 || averageBuyPrice === null || averageBuyPrice <= 0) {
    return null;
  }

  return {
    ticker: toAppTicker(item, stockInfo),
    symbol: normalizeSymbol(item.symbol),
    name: item.name,
    marketCountry: item.marketCountry,
    market: stockInfo?.market ?? null,
    currency,
    quantity,
    averageBuyPrice,
    lastPrice,
    marketValue,
    profitLossPercent: profitLossRate === null ? null : profitLossRate * 100
  };
}

function toPublicAccount(accountSeq: string, account?: TossInvestAccount | null) {
  return {
    accountSeq,
    accountType: account?.accountType ?? null
  };
}

function apiErrorResponse(error: unknown) {
  if (error instanceof TossInvestApiError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        requestId: error.requestId
      },
      { status: error.status > 0 ? error.status : 400 }
    );
  }

  return NextResponse.json(
    {
      error: error instanceof Error ? error.message : "토스증권 보유 종목을 불러오지 못했습니다."
    },
    { status: 500 }
  );
}

export async function GET(request: Request) {
  const client = getTossInvestClient();

  if (!client.isConfigured) {
    return NextResponse.json(
      {
        error: "TOSS_INVEST_CLIENT_ID와 TOSS_INVEST_CLIENT_SECRET을 설정해 주세요.",
        code: "missing-credentials"
      },
      { status: 400 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const symbol = searchParams.get("symbol")?.trim() || undefined;
    let selectedAccount: TossInvestAccount | null = null;
    const configuredAccountSeq = normalizeTossInvestAccountSeq(client.accountSeq);

    if (configuredAccountSeq === null) {
      return NextResponse.json(
        {
          error: "TOSS_INVEST_ACCOUNT_SEQ는 숫자 accountSeq만 입력해야 합니다. 계좌명이나 '계좌식별값' 같은 placeholder는 지우거나 숫자로 바꿔 주세요.",
          code: "invalid-account-seq"
        },
        { status: 400 }
      );
    }

    let accountSeq = configuredAccountSeq;

    if (!accountSeq) {
      const accounts = await client.getAccounts();
      selectedAccount = accounts[0] ?? null;
      accountSeq = selectedAccount?.accountSeq !== undefined ? String(selectedAccount.accountSeq) : "";
    }

    if (!accountSeq) {
      return NextResponse.json(
        {
          error: "토스증권에서 사용할 수 있는 종합매매 계좌를 찾지 못했습니다.",
          code: "account-not-found"
        },
        { status: 404 }
      );
    }

    const overview = await client.getHoldings(accountSeq, symbol);
    const items = Array.isArray(overview.items) ? overview.items : [];
    const symbols = Array.from(new Set(items.map((item) => normalizeSymbol(item.symbol)).filter(Boolean)));
    let stockInfoBySymbol = new Map<string, TossInvestStockInfo>();

    if (symbols.length > 0) {
      try {
        const stockInfos = await client.getStocks(symbols);
        stockInfoBySymbol = new Map(stockInfos.map((item) => [normalizeSymbol(item.symbol), item]));
      } catch (stockInfoError) {
        console.warn("Toss Invest holdings stock info lookup failed:", stockInfoError);
      }
    }

    const holdings = items
      .map((item) => normalizeHolding(item, stockInfoBySymbol.get(normalizeSymbol(item.symbol))))
      .filter((item): item is NonNullable<ReturnType<typeof normalizeHolding>> => item !== null);

    return NextResponse.json({
      account: toPublicAccount(accountSeq, selectedAccount),
      holdings,
      skippedCount: items.length - holdings.length,
      overview: {
        totalPurchaseAmount: overview.totalPurchaseAmount ?? null
      }
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
