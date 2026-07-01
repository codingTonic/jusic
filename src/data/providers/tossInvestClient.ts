export interface TossInvestClientOptions {
  clientId?: string;
  clientSecret?: string;
  accountSeq?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface TossInvestPrice {
  symbol: string;
  timestamp?: string | null;
  lastPrice: string;
  currency: "KRW" | "USD";
}

export interface TossInvestStockInfo {
  symbol: string;
  name: string;
  englishName: string;
  market: string;
  securityType: string;
  isCommonShare: boolean;
  status: string;
  currency: "KRW" | "USD";
  sharesOutstanding: string;
}

export interface TossInvestAccount {
  accountNo?: string;
  accountSeq: string | number;
  accountType?: string;
}

export interface TossInvestMoneyByCurrency {
  krw: string;
  usd?: string | null;
}

export interface TossInvestMarketValue {
  purchaseAmount: string;
  amount: string;
  amountAfterCost: string;
}

export interface TossInvestProfitLoss {
  amount: string;
  amountAfterCost: string;
  rate: string;
  rateAfterCost: string;
}

export interface TossInvestHoldingItem {
  symbol: string;
  name: string;
  marketCountry: "KR" | "US" | string;
  currency: "KRW" | "USD";
  quantity: string;
  lastPrice: string;
  averagePurchasePrice: string;
  marketValue?: TossInvestMarketValue;
  profitLoss?: TossInvestProfitLoss;
  dailyProfitLoss?: TossInvestProfitLoss;
  cost?: unknown;
}

export interface TossInvestHoldingsOverview {
  totalPurchaseAmount: TossInvestMoneyByCurrency;
  marketValue?: unknown;
  profitLoss?: unknown;
  dailyProfitLoss?: unknown;
  items: TossInvestHoldingItem[];
}

interface OAuth2TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface TossInvestErrorEnvelope {
  error?: {
    requestId?: string;
    code?: string;
    message?: string;
    data?: unknown;
  };
}

interface TokenCacheEntry {
  token: string;
  expiresAt: number;
}

const DEFAULT_BASE_URL = "https://openapi.tossinvest.com";
const TOKEN_EXPIRY_SAFETY_MS = 60_000;
const tokenCache = new Map<string, TokenCacheEntry>();

export class TossInvestApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;
  readonly data?: unknown;

  constructor(message: string, status: number, options: { code?: string; requestId?: string; data?: unknown } = {}) {
    super(message);
    this.name = "TossInvestApiError";
    this.status = status;
    this.code = options.code;
    this.requestId = options.requestId;
    this.data = options.data;
  }
}

function getEnv(name: string) {
  return typeof process !== "undefined" ? process.env[name] : undefined;
}

function getClientId() {
  return getEnv("TOSS_INVEST_CLIENT_ID") || getEnv("TOSSINVEST_CLIENT_ID") || "";
}

function getClientSecret() {
  return getEnv("TOSS_INVEST_CLIENT_SECRET") || getEnv("TOSSINVEST_CLIENT_SECRET") || "";
}

function getAccountSeq() {
  return getEnv("TOSS_INVEST_ACCOUNT_SEQ") || getEnv("TOSSINVEST_ACCOUNT_SEQ") || "";
}

function getBaseUrl() {
  return getEnv("TOSS_INVEST_BASE_URL") || DEFAULT_BASE_URL;
}

async function parseJsonResponse(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function buildUrl(baseUrl: string, path: string, query?: Record<string, string | number | boolean | undefined>) {
  const url = new URL(path, baseUrl);

  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  });

  return url;
}

export function normalizeTossInvestAccountSeq(value: string | number | undefined | null): string | null {
  if (value === undefined || value === null) {
    return "";
  }

  const normalized = String(value).trim();

  if (!normalized) {
    return "";
  }

  return /^\d+$/.test(normalized) ? normalized : null;
}

function toErrorMessage(status: number, body: unknown) {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as TossInvestErrorEnvelope).error;
    if (error?.message) {
      return error.message;
    }
    if (error?.code) {
      return `Toss Invest API error: ${error.code}`;
    }
  }

  if (body && typeof body === "object" && "error_description" in body) {
    return String((body as { error_description?: unknown }).error_description);
  }

  return `Toss Invest API request failed with HTTP ${status}`;
}

function toApiError(response: Response, body: unknown) {
  const envelope = body && typeof body === "object" && "error" in body ? (body as TossInvestErrorEnvelope) : null;
  const error = envelope?.error;

  return new TossInvestApiError(toErrorMessage(response.status, body), response.status, {
    code: error?.code,
    requestId: error?.requestId ?? response.headers.get("x-request-id") ?? undefined,
    data: error?.data
  });
}

export class TossInvestClient {
  readonly clientId: string;
  readonly accountSeq: string;
  readonly baseUrl: string;

  private readonly clientSecret: string;
  private readonly fetchImpl: typeof fetch;
  private readonly cacheKey: string;

  constructor(options: TossInvestClientOptions = {}) {
    this.clientId = options.clientId ?? getClientId();
    this.clientSecret = options.clientSecret ?? getClientSecret();
    this.accountSeq = options.accountSeq ?? getAccountSeq();
    this.baseUrl = options.baseUrl ?? getBaseUrl();
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.cacheKey = `${this.baseUrl}:${this.clientId}`;
  }

  get isConfigured() {
    return Boolean(this.clientId && this.clientSecret);
  }

  clearTokenCache() {
    tokenCache.delete(this.cacheKey);
  }

  async getAccessToken() {
    if (!this.isConfigured) {
      throw new TossInvestApiError("TOSS_INVEST_CLIENT_ID와 TOSS_INVEST_CLIENT_SECRET이 필요합니다.", 0, {
        code: "missing-credentials"
      });
    }

    const cached = tokenCache.get(this.cacheKey);
    const now = Date.now();

    if (cached && cached.expiresAt - TOKEN_EXPIRY_SAFETY_MS > now) {
      return cached.token;
    }

    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: this.clientId,
      client_secret: this.clientSecret
    });
    const response = await this.fetchImpl(buildUrl(this.baseUrl, "/oauth2/token"), {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body
    });
    const data = await parseJsonResponse(response);

    if (!response.ok) {
      throw toApiError(response, data);
    }

    const tokenResponse = data as OAuth2TokenResponse;

    if (!tokenResponse.access_token || tokenResponse.token_type.toLowerCase() !== "bearer") {
      throw new TossInvestApiError("토스증권 토큰 응답 형식이 올바르지 않습니다.", response.status, {
        code: "invalid-token-response"
      });
    }

    tokenCache.set(this.cacheKey, {
      token: tokenResponse.access_token,
      expiresAt: now + tokenResponse.expires_in * 1000
    });

    return tokenResponse.access_token;
  }

  async request<T>(
    path: string,
    options: {
      query?: Record<string, string | number | boolean | undefined>;
      method?: "GET" | "POST";
      body?: unknown;
      accountSeq?: string | number;
      requiresAccount?: boolean;
      retryOnUnauthorized?: boolean;
    } = {}
  ): Promise<T> {
    const accountSeq = options.accountSeq ?? this.accountSeq;
    const normalizedAccountSeq = normalizeTossInvestAccountSeq(accountSeq);

    if (normalizedAccountSeq === null) {
      throw new TossInvestApiError("TOSS_INVEST_ACCOUNT_SEQ는 숫자 accountSeq만 입력해야 합니다. 계좌명이나 한글 placeholder는 제거해 주세요.", 0, {
        code: "invalid-account-seq"
      });
    }

    if (options.requiresAccount && !normalizedAccountSeq) {
      throw new TossInvestApiError("계좌 API 호출에는 TOSS_INVEST_ACCOUNT_SEQ 또는 accountSeq가 필요합니다.", 0, {
        code: "missing-account"
      });
    }

    const token = await this.getAccessToken();
    const headers: HeadersInit = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json"
    };

    if (normalizedAccountSeq) {
      headers["X-Tossinvest-Account"] = normalizedAccountSeq;
    }
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const response = await this.fetchImpl(buildUrl(this.baseUrl, path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store"
    });
    const data = await parseJsonResponse(response);

    if (!response.ok) {
      const shouldRetry =
        response.status === 401 && options.retryOnUnauthorized !== false && data && typeof data === "object";

      if (shouldRetry) {
        this.clearTokenCache();
        return this.request<T>(path, {
          ...options,
          retryOnUnauthorized: false
        });
      }

      throw toApiError(response, data);
    }

    if (data && typeof data === "object" && "result" in data) {
      return (data as { result: T }).result;
    }

    return data as T;
  }

  getPrices(symbols: string[]) {
    return this.request<TossInvestPrice[]>("/api/v1/prices", {
      query: {
        symbols: symbols.join(",")
      }
    });
  }

  getStocks(symbols: string[]) {
    return this.request<TossInvestStockInfo[]>("/api/v1/stocks", {
      query: {
        symbols: symbols.join(",")
      }
    });
  }

  getAccounts() {
    return this.request<TossInvestAccount[]>("/api/v1/accounts");
  }

  getHoldings(accountSeq?: string | number, symbol?: string) {
    return this.request<TossInvestHoldingsOverview>("/api/v1/holdings", {
      accountSeq,
      requiresAccount: true,
      query: {
        symbol
      }
    });
  }
}

export function getTossInvestClient(options?: TossInvestClientOptions) {
  return new TossInvestClient(options);
}
