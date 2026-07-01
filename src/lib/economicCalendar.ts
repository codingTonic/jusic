import type { EconomicCalendarEvent, EconomicCalendarResponse } from "@/types/market";

const SOURCE_URLS = {
  blsCpi: "https://www.bls.gov/schedule/news_release/cpi.htm",
  blsEmployment: "https://www.bls.gov/schedule/news_release/empsit.htm",
  blsPpi: "https://www.bls.gov/schedule/news_release/ppi.htm",
  beaSchedule: "https://www.bea.gov/news/schedule",
  censusCalendar: "https://www.census.gov/economic-indicators/calendar-listview.html",
  fomcCalendar: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
  tradingEconomicsCalendar: "https://docs.tradingeconomics.com/economic_calendar/snapshot/"
} as const;

const RECENT_EVENT_WINDOW_MS = 1000 * 60 * 60 * 24 * 3;
const PREVIOUS_VALUE_TTL_MS = 1000 * 60 * 60 * 6;
const CONSENSUS_VALUE_TTL_MS = 1000 * 60 * 20;
const FRED_FETCH_TIMEOUT_MS = 2500;
const TRADING_ECONOMICS_FETCH_TIMEOUT_MS = 3500;

type EconomicMetricKey = "cpi_mom" | "ppi_mom" | "core_pce_mom" | "payroll_change" | "retail_sales_mom" | "real_gdp" | "fed_rate";

type PreviousValue = {
  value: string;
  source: string;
  updatedAt: string | null;
};

type PreviousValueMap = Partial<Record<EconomicMetricKey, PreviousValue>>;
type CalendarValue = PreviousValue;
type ConsensusValueMap = Partial<
  Record<
    EconomicMetricKey,
    {
      result?: CalendarValue;
      forecast?: CalendarValue;
      previous?: CalendarValue;
    }
  >
>;

type PreviousValueCache = {
  expiresAt: number;
  values: PreviousValueMap;
};

let previousValueCache: PreviousValueCache | null = null;
let consensusValueCache: { expiresAt: number; values: ConsensusValueMap } | null = null;

const DEFAULT_PREVIOUS_VALUES: PreviousValueMap = {
  cpi_mom: {
    value: "0.5%",
    source: "FRED CPIAUCSL",
    updatedAt: "2026-05-01"
  },
  ppi_mom: {
    value: "1.4%",
    source: "FRED PPIFIS",
    updatedAt: "2026-04-01"
  },
  core_pce_mom: {
    value: "0.2%",
    source: "FRED PCEPILFE",
    updatedAt: "2026-04-01"
  },
  payroll_change: {
    value: "+172K",
    source: "FRED PAYEMS",
    updatedAt: "2026-05-01"
  },
  retail_sales_mom: {
    value: "0.5%",
    source: "FRED RSAFS",
    updatedAt: "2026-04-01"
  },
  real_gdp: {
    value: "1.6%",
    source: "FRED A191RL1Q225SBEA",
    updatedAt: "2026-Q1"
  },
  fed_rate: {
    value: "3.50~3.75%",
    source: "FRED DFEDTARL/DFEDTARU",
    updatedAt: "2026-06-10"
  }
};

type EventTemplate = Omit<EconomicCalendarEvent, "id" | "releaseAt" | "referencePeriod" | "valueSnapshot"> & {
  metricLabel: string;
  unitLabel: string;
};

const inflationCpi: EventTemplate = {
  name: "소비자물가지수 CPI",
  shortName: "CPI",
  category: "inflation",
  importance: "high",
  releaseTimeEt: "08:30 ET",
  source: "BLS",
  sourceUrl: SOURCE_URLS.blsCpi,
  metricLabel: "CPI 전월 대비",
  unitLabel: "%",
  impactDirection: "lower-good",
  oneLineMeaning: "미국 소비자가 실제로 체감하는 물가 압력을 보여주는 대표 지표입니다.",
  ifHigher: "예상보다 높으면 금리 인하 기대가 약해져 성장주와 기술주에는 부담이 될 수 있습니다.",
  ifLower: "예상보다 낮으면 인플레이션 부담이 줄어 주식시장에는 대체로 우호적으로 해석됩니다.",
  beginnerRule: "물가 지표는 보통 '예상보다 낮을수록' 주식에 편합니다.",
  marketFocus: ["금리", "나스닥", "달러", "채권금리"]
};

const inflationPpi: EventTemplate = {
  name: "생산자물가지수 PPI",
  shortName: "PPI",
  category: "inflation",
  importance: "medium",
  releaseTimeEt: "08:30 ET",
  source: "BLS",
  sourceUrl: SOURCE_URLS.blsPpi,
  metricLabel: "PPI 전월 대비",
  unitLabel: "%",
  impactDirection: "lower-good",
  oneLineMeaning: "기업이 부담하는 원가와 도매 단계 물가 압력을 확인하는 지표입니다.",
  ifHigher: "예상보다 높으면 기업 마진 압박과 향후 소비자물가 상승 우려가 커질 수 있습니다.",
  ifLower: "예상보다 낮으면 원가 부담 완화와 물가 둔화 신호로 받아들여질 수 있습니다.",
  beginnerRule: "CPI보다 한 단계 앞선 물가 신호로 보고, 낮게 나오면 대체로 부담이 줄어듭니다.",
  marketFocus: ["인플레이션", "마진", "채권금리"]
};

const pceInflation: EventTemplate = {
  name: "개인소득·소비지출 PCE",
  shortName: "PCE",
  category: "inflation",
  importance: "high",
  releaseTimeEt: "08:30 ET",
  source: "BEA",
  sourceUrl: SOURCE_URLS.beaSchedule,
  metricLabel: "Core PCE 전월 대비",
  unitLabel: "%",
  impactDirection: "lower-good",
  oneLineMeaning: "연준이 물가 판단에 특히 참고하는 소비·물가 지표입니다.",
  ifHigher: "예상보다 높으면 연준이 금리를 오래 높게 유지할 수 있다는 우려가 커집니다.",
  ifLower: "예상보다 낮으면 물가 둔화와 금리 부담 완화 기대가 생길 수 있습니다.",
  beginnerRule: "PCE도 물가 지표라서 보통 예상보다 낮을 때 주식에 더 편합니다.",
  marketFocus: ["연준", "금리", "소비", "성장주"]
};

const employmentSituation: EventTemplate = {
  name: "고용보고서",
  shortName: "고용",
  category: "labor",
  importance: "high",
  releaseTimeEt: "08:30 ET",
  source: "BLS",
  sourceUrl: SOURCE_URLS.blsEmployment,
  metricLabel: "비농업 신규고용",
  unitLabel: "K",
  impactDirection: "balanced",
  oneLineMeaning: "비농업 고용, 실업률, 임금 상승률로 미국 노동시장의 체력을 봅니다.",
  ifHigher: "고용이 너무 강하면 임금·물가 압력 때문에 금리 부담이 커질 수 있습니다.",
  ifLower: "고용이 둔화되면 금리 인하 기대는 생기지만 경기 침체 우려도 같이 커질 수 있습니다.",
  beginnerRule: "고용은 '무조건 높으면 좋다'가 아니라, 과열도 침체도 아닌 적당한 둔화가 중요합니다.",
  marketFocus: ["실업률", "임금", "금리", "경기침체"]
};

const retailSales: EventTemplate = {
  name: "소매판매",
  shortName: "소매판매",
  category: "consumer",
  importance: "medium",
  releaseTimeEt: "08:30 ET",
  source: "Census",
  sourceUrl: SOURCE_URLS.censusCalendar,
  metricLabel: "소매판매 전월 대비",
  unitLabel: "%",
  impactDirection: "balanced",
  oneLineMeaning: "미국 소비자가 얼마나 지갑을 열고 있는지 보여주는 소비 경기 지표입니다.",
  ifHigher: "적당히 높으면 소비가 탄탄하다는 뜻이지만, 너무 강하면 금리 부담으로 해석될 수 있습니다.",
  ifLower: "낮으면 물가 부담은 줄 수 있지만 소비 둔화와 경기 약화 우려가 커질 수 있습니다.",
  beginnerRule: "소비 지표는 '적당한 성장'이 좋고, 너무 뜨겁거나 급격히 식으면 부담입니다.",
  marketFocus: ["소비재", "경기", "금리", "실적"]
};

const gdp: EventTemplate = {
  name: "국내총생산 GDP",
  shortName: "GDP",
  category: "growth",
  importance: "medium",
  releaseTimeEt: "08:30 ET",
  source: "BEA",
  sourceUrl: SOURCE_URLS.beaSchedule,
  metricLabel: "실질 GDP 연율",
  unitLabel: "%",
  impactDirection: "balanced",
  oneLineMeaning: "미국 경제 전체가 얼마나 성장했는지 보여주는 대표 성장 지표입니다.",
  ifHigher: "성장이 탄탄하다는 신호지만, 과열로 해석되면 금리 부담이 따라올 수 있습니다.",
  ifLower: "성장 둔화는 금리 인하 기대를 만들 수 있지만 경기 침체 우려도 키울 수 있습니다.",
  beginnerRule: "GDP는 숫자 하나보다 물가와 고용이 같이 안정적인지가 더 중요합니다.",
  marketFocus: ["경기", "이익전망", "금리"]
};

const fomc: EventTemplate = {
  name: "FOMC 기준금리 결정",
  shortName: "FOMC",
  category: "policy",
  importance: "high",
  releaseTimeEt: "14:00 ET",
  source: "Federal Reserve",
  sourceUrl: SOURCE_URLS.fomcCalendar,
  metricLabel: "기준금리 범위",
  unitLabel: "%",
  impactDirection: "policy-dovish-good",
  oneLineMeaning: "연준이 기준금리와 향후 통화정책 방향을 제시하는 이벤트입니다.",
  ifHigher: "금리 전망이 높아지거나 발언이 매파적이면 주식 밸류에이션에는 부담입니다.",
  ifLower: "금리 인하 기대가 커지거나 발언이 완화적이면 성장주에는 우호적으로 해석될 수 있습니다.",
  beginnerRule: "FOMC는 금리 숫자보다 점도표와 기자회견의 톤이 더 크게 움직일 때가 많습니다.",
  marketFocus: ["연준", "금리", "나스닥", "환율"]
};

function buildEvent(template: EventTemplate, id: string, releaseAt: string, referencePeriod: string): EconomicCalendarEvent {
  const { metricLabel, unitLabel, ...eventTemplate } = template;

  return {
    ...eventTemplate,
    id,
    releaseAt,
    referencePeriod,
    valueSnapshot: {
      metricLabel,
      unitLabel,
      status: "scheduled",
      result: null,
      forecast: null,
      previous: null,
      source: "공식 일정 기반, 결과·예측값 미연동",
      updatedAt: null
    }
  };
}

function withValueStatus(event: EconomicCalendarEvent, nowTime: number): EconomicCalendarEvent {
  const releaseTime = new Date(event.releaseAt).getTime();
  const hasResult = event.valueSnapshot.result !== null;
  const status = hasResult ? "released" : releaseTime <= nowTime ? "pending-update" : "scheduled";

  return {
    ...event,
    valueSnapshot: {
      ...event.valueSnapshot,
      status
    }
  };
}

function getMetricKey(event: EconomicCalendarEvent): EconomicMetricKey | null {
  if (event.shortName === "CPI") return "cpi_mom";
  if (event.shortName === "PPI") return "ppi_mom";
  if (event.shortName === "PCE") return "core_pce_mom";
  if (event.shortName === "고용") return "payroll_change";
  if (event.shortName === "소매판매") return "retail_sales_mom";
  if (event.shortName === "GDP") return "real_gdp";
  if (event.shortName === "FOMC") return "fed_rate";
  return null;
}

export function applyEconomicPreviousValues(response: EconomicCalendarResponse, previousValues: PreviousValueMap): EconomicCalendarResponse {
  return {
    ...response,
    source: `${response.source}, FRED previous values`,
    sourceUrls: Array.from(new Set([...response.sourceUrls, "https://fred.stlouisfed.org/"])),
    events: response.events.map((event) => {
      const metricKey = getMetricKey(event);
      const previousValue = metricKey ? previousValues[metricKey] : null;

      if (!previousValue) return event;

      return {
        ...event,
        valueSnapshot: {
          ...event.valueSnapshot,
          previous: previousValue.value,
          source: previousValue.source,
          updatedAt: previousValue.updatedAt
        }
      };
    })
  };
}

export function applyEconomicConsensusValues(response: EconomicCalendarResponse, consensusValues: ConsensusValueMap): EconomicCalendarResponse {
  return {
    ...response,
    source: `${response.source}, Trading Economics consensus values`,
    sourceUrls: Array.from(new Set([...response.sourceUrls, SOURCE_URLS.tradingEconomicsCalendar])),
    events: response.events.map((event) => {
      const metricKey = getMetricKey(event);
      const values = metricKey ? consensusValues[metricKey] : null;

      if (!values) return event;

      const source = values.result?.source ?? values.forecast?.source ?? values.previous?.source ?? event.valueSnapshot.source;
      const updatedAt = values.result?.updatedAt ?? values.forecast?.updatedAt ?? values.previous?.updatedAt ?? event.valueSnapshot.updatedAt;

      return {
        ...event,
        valueSnapshot: {
          ...event.valueSnapshot,
          result: values.result?.value ?? event.valueSnapshot.result,
          forecast: values.forecast?.value ?? event.valueSnapshot.forecast,
          previous: values.previous?.value ?? event.valueSnapshot.previous,
          source,
          updatedAt
        }
      };
    })
  };
}

export const economicCalendarEvents: EconomicCalendarEvent[] = [
  buildEvent(inflationPpi, "ppi-2026-05", "2026-06-11T08:30:00-04:00", "2026년 5월"),
  buildEvent(retailSales, "retail-sales-2026-05", "2026-06-17T08:30:00-04:00", "2026년 5월"),
  buildEvent(fomc, "fomc-2026-06", "2026-06-17T14:00:00-04:00", "2026년 6월 회의"),
  buildEvent(gdp, "gdp-2026-q1-third", "2026-06-25T08:30:00-04:00", "2026년 1분기 3차 추정"),
  buildEvent(pceInflation, "pce-2026-05", "2026-06-25T08:30:00-04:00", "2026년 5월"),

  buildEvent(employmentSituation, "employment-2026-06", "2026-07-02T08:30:00-04:00", "2026년 6월"),
  buildEvent(inflationCpi, "cpi-2026-06", "2026-07-14T08:30:00-04:00", "2026년 6월"),
  buildEvent(inflationPpi, "ppi-2026-06", "2026-07-15T08:30:00-04:00", "2026년 6월"),
  buildEvent(retailSales, "retail-sales-2026-06", "2026-07-16T08:30:00-04:00", "2026년 6월"),
  buildEvent(fomc, "fomc-2026-07", "2026-07-29T14:00:00-04:00", "2026년 7월 회의"),
  buildEvent(gdp, "gdp-2026-q2-advance", "2026-07-30T08:30:00-04:00", "2026년 2분기 속보치"),
  buildEvent(pceInflation, "pce-2026-06", "2026-07-30T08:30:00-04:00", "2026년 6월"),

  buildEvent(employmentSituation, "employment-2026-07", "2026-08-07T08:30:00-04:00", "2026년 7월"),
  buildEvent(inflationCpi, "cpi-2026-07", "2026-08-12T08:30:00-04:00", "2026년 7월"),
  buildEvent(inflationPpi, "ppi-2026-07", "2026-08-13T08:30:00-04:00", "2026년 7월"),
  buildEvent(retailSales, "retail-sales-2026-07", "2026-08-14T08:30:00-04:00", "2026년 7월"),
  buildEvent(gdp, "gdp-2026-q2-second", "2026-08-26T08:30:00-04:00", "2026년 2분기 2차 추정"),
  buildEvent(pceInflation, "pce-2026-07", "2026-08-26T08:30:00-04:00", "2026년 7월"),

  buildEvent(employmentSituation, "employment-2026-08", "2026-09-04T08:30:00-04:00", "2026년 8월"),
  buildEvent(inflationPpi, "ppi-2026-08", "2026-09-10T08:30:00-04:00", "2026년 8월"),
  buildEvent(inflationCpi, "cpi-2026-08", "2026-09-11T08:30:00-04:00", "2026년 8월"),
  buildEvent(fomc, "fomc-2026-09", "2026-09-16T14:00:00-04:00", "2026년 9월 회의"),
  buildEvent(retailSales, "retail-sales-2026-08", "2026-09-16T08:30:00-04:00", "2026년 8월"),
  buildEvent(gdp, "gdp-2026-q2-third", "2026-09-30T08:30:00-04:00", "2026년 2분기 3차 추정"),
  buildEvent(pceInflation, "pce-2026-08", "2026-09-30T08:30:00-04:00", "2026년 8월"),

  buildEvent(employmentSituation, "employment-2026-09", "2026-10-02T08:30:00-04:00", "2026년 9월"),
  buildEvent(inflationCpi, "cpi-2026-09", "2026-10-14T08:30:00-04:00", "2026년 9월"),
  buildEvent(inflationPpi, "ppi-2026-09", "2026-10-15T08:30:00-04:00", "2026년 9월"),
  buildEvent(retailSales, "retail-sales-2026-09", "2026-10-15T08:30:00-04:00", "2026년 9월"),
  buildEvent(fomc, "fomc-2026-10", "2026-10-28T14:00:00-04:00", "2026년 10월 회의"),
  buildEvent(gdp, "gdp-2026-q3-advance", "2026-10-29T08:30:00-04:00", "2026년 3분기 속보치"),
  buildEvent(pceInflation, "pce-2026-09", "2026-10-29T08:30:00-04:00", "2026년 9월"),

  buildEvent(employmentSituation, "employment-2026-10", "2026-11-06T08:30:00-05:00", "2026년 10월"),
  buildEvent(inflationCpi, "cpi-2026-10", "2026-11-10T08:30:00-05:00", "2026년 10월"),
  buildEvent(inflationPpi, "ppi-2026-10", "2026-11-13T08:30:00-05:00", "2026년 10월"),
  buildEvent(retailSales, "retail-sales-2026-10", "2026-11-17T08:30:00-05:00", "2026년 10월"),
  buildEvent(gdp, "gdp-2026-q3-second", "2026-11-25T08:30:00-05:00", "2026년 3분기 2차 추정"),
  buildEvent(pceInflation, "pce-2026-10", "2026-11-25T08:30:00-05:00", "2026년 10월"),

  buildEvent(employmentSituation, "employment-2026-11", "2026-12-04T08:30:00-05:00", "2026년 11월"),
  buildEvent(fomc, "fomc-2026-12", "2026-12-09T14:00:00-05:00", "2026년 12월 회의"),
  buildEvent(inflationCpi, "cpi-2026-11", "2026-12-10T08:30:00-05:00", "2026년 11월"),
  buildEvent(inflationPpi, "ppi-2026-11", "2026-12-15T08:30:00-05:00", "2026년 11월"),
  buildEvent(retailSales, "retail-sales-2026-11", "2026-12-16T08:30:00-05:00", "2026년 11월"),
  buildEvent(gdp, "gdp-2026-q3-third", "2026-12-23T08:30:00-05:00", "2026년 3분기 3차 추정"),
  buildEvent(pceInflation, "pce-2026-11", "2026-12-23T08:30:00-05:00", "2026년 11월")
].sort((left, right) => new Date(left.releaseAt).getTime() - new Date(right.releaseAt).getTime());

export function getEconomicCalendar({ now = new Date(), limit = 10 }: { now?: Date; limit?: number } = {}): EconomicCalendarResponse {
  const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(30, Math.floor(limit))) : 10;
  const nowTime = now.getTime();
  const visibleEvents = economicCalendarEvents.filter((event) => new Date(event.releaseAt).getTime() >= nowTime - RECENT_EVENT_WINDOW_MS);
  const fallbackEvents = economicCalendarEvents.slice(-safeLimit);

  return {
    generatedAt: now.toISOString(),
    source: "BLS, BEA, Census, Federal Reserve official schedules",
    sourceUrls: Object.values(SOURCE_URLS),
    events: (visibleEvents.length > 0 ? visibleEvents : fallbackEvents)
      .slice(0, safeLimit)
      .map((event) => withValueStatus(event, nowTime))
  };
}

function parseFredCsv(csv: string) {
  return csv
    .trim()
    .split(/\r?\n/u)
    .slice(1)
    .map((line) => {
      const [date, rawValue] = line.split(",");
      const value = Number(rawValue);

      if (!date || rawValue === "." || !Number.isFinite(value)) return null;

      return { date, value };
    })
    .filter((row): row is { date: string; value: number } => row !== null);
}

async function fetchFredSeries(seriesId: string) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FRED_FETCH_TIMEOUT_MS);

  const response = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`, {
    cache: "no-store",
    signal: controller.signal
  }).finally(() => clearTimeout(timeoutId));

  if (!response.ok) {
    throw new Error(`FRED ${seriesId} 값을 불러오지 못했습니다.`);
  }

  return parseFredCsv(await response.text());
}

function formatPercentValue(value: number) {
  return `${value.toFixed(1)}%`;
}

function buildMonthOverMonthValue(seriesId: string, observations: Array<{ date: string; value: number }>): PreviousValue | null {
  if (observations.length < 2) return null;

  const latest = observations[observations.length - 1];
  const previous = observations[observations.length - 2];
  const change = ((latest.value - previous.value) / previous.value) * 100;

  return {
    value: formatPercentValue(change),
    source: `FRED ${seriesId}`,
    updatedAt: latest.date
  };
}

function buildPayrollChangeValue(observations: Array<{ date: string; value: number }>): PreviousValue | null {
  if (observations.length < 2) return null;

  const latest = observations[observations.length - 1];
  const previous = observations[observations.length - 2];
  const changeInThousands = latest.value - previous.value;

  return {
    value: `${changeInThousands >= 0 ? "+" : ""}${Math.round(changeInThousands).toLocaleString("ko-KR")}K`,
    source: "FRED PAYEMS",
    updatedAt: latest.date
  };
}

function buildLatestPercentValue(seriesId: string, observations: Array<{ date: string; value: number }>): PreviousValue | null {
  if (observations.length === 0) return null;

  const latest = observations[observations.length - 1];

  return {
    value: formatPercentValue(latest.value),
    source: `FRED ${seriesId}`,
    updatedAt: latest.date
  };
}

function buildFedRateValue({
  lower,
  upper
}: {
  lower: Array<{ date: string; value: number }>;
  upper: Array<{ date: string; value: number }>;
}): PreviousValue | null {
  if (lower.length === 0 || upper.length === 0) return null;

  const latestLower = lower[lower.length - 1];
  const latestUpper = upper[upper.length - 1];

  return {
    value: `${latestLower.value.toFixed(2)}~${latestUpper.value.toFixed(2)}%`,
    source: "FRED DFEDTARL/DFEDTARU",
    updatedAt: latestUpper.date
  };
}

async function getPreviousEconomicValues({ refresh = false }: { refresh?: boolean } = {}): Promise<PreviousValueMap> {
  const now = Date.now();
  if (!refresh && previousValueCache && previousValueCache.expiresAt > now) {
    return previousValueCache.values;
  }

  const [cpi, ppi, corePce, payrolls, retailSales, realGdp, fedLower, fedUpper] = await Promise.allSettled([
    fetchFredSeries("CPIAUCSL"),
    fetchFredSeries("PPIFIS"),
    fetchFredSeries("PCEPILFE"),
    fetchFredSeries("PAYEMS"),
    fetchFredSeries("RSAFS"),
    fetchFredSeries("A191RL1Q225SBEA"),
    fetchFredSeries("DFEDTARL"),
    fetchFredSeries("DFEDTARU")
  ]);

  const values: PreviousValueMap = { ...DEFAULT_PREVIOUS_VALUES };

  if (cpi.status === "fulfilled") values.cpi_mom = buildMonthOverMonthValue("CPIAUCSL", cpi.value) ?? undefined;
  if (ppi.status === "fulfilled") values.ppi_mom = buildMonthOverMonthValue("PPIFIS", ppi.value) ?? undefined;
  if (corePce.status === "fulfilled") values.core_pce_mom = buildMonthOverMonthValue("PCEPILFE", corePce.value) ?? undefined;
  if (payrolls.status === "fulfilled") values.payroll_change = buildPayrollChangeValue(payrolls.value) ?? undefined;
  if (retailSales.status === "fulfilled") values.retail_sales_mom = buildMonthOverMonthValue("RSAFS", retailSales.value) ?? undefined;
  if (realGdp.status === "fulfilled") values.real_gdp = buildLatestPercentValue("A191RL1Q225SBEA", realGdp.value) ?? undefined;
  if (fedLower.status === "fulfilled" && fedUpper.status === "fulfilled") {
    values.fed_rate = buildFedRateValue({ lower: fedLower.value, upper: fedUpper.value }) ?? undefined;
  }

  previousValueCache = {
    expiresAt: now + PREVIOUS_VALUE_TTL_MS,
    values
  };

  return values;
}

type TradingEconomicsCalendarRow = {
  Date?: string;
  Country?: string;
  Category?: string;
  Event?: string;
  Reference?: string;
  Actual?: string | number | null;
  Previous?: string | number | null;
  Forecast?: string | number | null;
  TEForecast?: string | number | null;
  LastUpdate?: string | null;
  Unit?: string | null;
};

function getTradingEconomicsApiKey() {
  const rawKey = process.env.TRADING_ECONOMICS_API_KEY?.trim();
  if (!rawKey || rawKey === "your_trading_economics_api_key_here") return null;
  return rawKey;
}

function toDateKey(value: string) {
  return value.slice(0, 10);
}

function addDays(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getEventDateRange(events: EconomicCalendarEvent[]) {
  const dateKeys = events.map((event) => toDateKey(event.releaseAt)).sort();
  const firstDate = dateKeys[0] ?? new Date().toISOString().slice(0, 10);
  const lastDate = dateKeys[dateKeys.length - 1] ?? firstDate;

  return {
    startDate: addDays(firstDate, -1),
    endDate: addDays(lastDate, 1)
  };
}

function normalizeText(value: unknown) {
  return String(value ?? "").toLowerCase();
}

function rowText(row: TradingEconomicsCalendarRow) {
  return `${normalizeText(row.Category)} ${normalizeText(row.Event)}`;
}

function rowMatchesMetric(row: TradingEconomicsCalendarRow, metricKey: EconomicMetricKey) {
  const text = rowText(row);

  if (metricKey === "cpi_mom") {
    return (text.includes("cpi") || text.includes("consumer price")) && text.includes("mom") && !text.includes("core");
  }
  if (metricKey === "ppi_mom") {
    return (text.includes("ppi") || text.includes("producer price")) && text.includes("mom") && !text.includes("core");
  }
  if (metricKey === "core_pce_mom") {
    return text.includes("core") && text.includes("pce") && text.includes("mom");
  }
  if (metricKey === "payroll_change") {
    return text.includes("non farm payroll") || text.includes("nonfarm payroll");
  }
  if (metricKey === "retail_sales_mom") {
    return text.includes("retail sales") && text.includes("mom");
  }
  if (metricKey === "real_gdp") {
    return text.includes("gdp growth rate");
  }
  if (metricKey === "fed_rate") {
    return text.includes("fed interest rate") || text.includes("fed funds rate") || text.includes("interest rate decision");
  }

  return false;
}

function dateDistance(left: string | undefined, right: string) {
  const leftTime = left ? new Date(left).getTime() : Number.NaN;
  const rightTime = new Date(right).getTime();
  if (!Number.isFinite(leftTime) || !Number.isFinite(rightTime)) return Number.MAX_SAFE_INTEGER;
  return Math.abs(leftTime - rightTime);
}

function normalizeEconomicValue(rawValue: unknown, unit: string | null | undefined, metricKey: EconomicMetricKey) {
  if (rawValue === null || rawValue === undefined) return null;

  const value = String(rawValue).trim();
  if (!value) return null;
  if (value.includes("%") || value.toLowerCase().endsWith("k") || value.includes("~")) return value;
  if (metricKey === "payroll_change") return `${value}K`;
  if (metricKey === "fed_rate") return `${value}%`;
  if (unit === "%") return `${value}%`;

  return value;
}

function buildConsensusValue(rawValue: unknown, row: TradingEconomicsCalendarRow, metricKey: EconomicMetricKey): CalendarValue | null {
  const value = normalizeEconomicValue(rawValue, row.Unit, metricKey);
  if (!value) return null;

  return {
    value,
    source: "Trading Economics",
    updatedAt: row.LastUpdate ?? row.Date ?? null
  };
}

function selectTradingEconomicsRow(
  rows: TradingEconomicsCalendarRow[],
  event: EconomicCalendarEvent,
  metricKey: EconomicMetricKey
) {
  return rows
    .filter((row) => normalizeText(row.Country).includes("united states"))
    .filter((row) => rowMatchesMetric(row, metricKey))
    .sort((left, right) => dateDistance(left.Date, event.releaseAt) - dateDistance(right.Date, event.releaseAt))[0];
}

async function fetchTradingEconomicsRows(events: EconomicCalendarEvent[], apiKey: string) {
  const { startDate, endDate } = getEventDateRange(events);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TRADING_ECONOMICS_FETCH_TIMEOUT_MS);
  const encodedKey = encodeURIComponent(apiKey);
  const url = `https://api.tradingeconomics.com/calendar/country/united%20states/${startDate}/${endDate}?c=${encodedKey}&f=json`;

  const response = await fetch(url, {
    cache: "no-store",
    signal: controller.signal
  }).finally(() => clearTimeout(timeoutId));

  if (!response.ok) {
    throw new Error("Trading Economics 예측값을 불러오지 못했습니다.");
  }

  const data = await response.json();
  return Array.isArray(data) ? (data as TradingEconomicsCalendarRow[]) : [];
}

async function getConsensusEconomicValues({
  events,
  refresh = false
}: {
  events: EconomicCalendarEvent[];
  refresh?: boolean;
}): Promise<ConsensusValueMap> {
  const apiKey = getTradingEconomicsApiKey();
  if (!apiKey || events.length === 0) return {};

  const now = Date.now();
  if (!refresh && consensusValueCache && consensusValueCache.expiresAt > now) {
    return consensusValueCache.values;
  }

  const rows = await fetchTradingEconomicsRows(events, apiKey);
  const values: ConsensusValueMap = {};

  for (const event of events) {
    const metricKey = getMetricKey(event);
    if (!metricKey) continue;

    const row = selectTradingEconomicsRow(rows, event, metricKey);
    if (!row) continue;

    values[metricKey] = {
      result: buildConsensusValue(row.Actual, row, metricKey) ?? undefined,
      forecast: buildConsensusValue(row.Forecast, row, metricKey) ?? buildConsensusValue(row.TEForecast, row, metricKey) ?? undefined,
      previous: buildConsensusValue(row.Previous, row, metricKey) ?? undefined
    };
  }

  consensusValueCache = {
    expiresAt: now + CONSENSUS_VALUE_TTL_MS,
    values
  };

  return values;
}

export async function getEconomicCalendarWithMarketValues({
  now = new Date(),
  limit = 10,
  refreshPreviousValues = false,
  refreshConsensusValues = false
}: {
  now?: Date;
  limit?: number;
  refreshPreviousValues?: boolean;
  refreshConsensusValues?: boolean;
} = {}): Promise<EconomicCalendarResponse> {
  const response = getEconomicCalendar({ now, limit });

  const previousValuesPromise = getPreviousEconomicValues({ refresh: refreshPreviousValues }).catch(() => DEFAULT_PREVIOUS_VALUES);
  const consensusValuesPromise = getConsensusEconomicValues({
    events: response.events,
    refresh: refreshConsensusValues
  }).catch(() => ({}));
  const [previousValues, consensusValues] = await Promise.all([previousValuesPromise, consensusValuesPromise]);

  return applyEconomicConsensusValues(applyEconomicPreviousValues(response, previousValues), consensusValues);
}

export async function getEconomicCalendarWithPreviousValues({
  now = new Date(),
  limit = 10,
  refreshPreviousValues = false
}: {
  now?: Date;
  limit?: number;
  refreshPreviousValues?: boolean;
} = {}): Promise<EconomicCalendarResponse> {
  return getEconomicCalendarWithMarketValues({ now, limit, refreshPreviousValues });
}
