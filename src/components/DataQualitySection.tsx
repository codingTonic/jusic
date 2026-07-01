import type { StockDataProviderMetadata } from "@/data/providers/types";
import type { StockData } from "@/types/stock";

interface DataQualitySectionProps {
  stock: StockData;
  provider: StockDataProviderMetadata;
}

interface MetricCheck {
  label: string;
  value: number | null | undefined;
  optional?: boolean;
}

type QualityTone = "good" | "watch" | "risk";

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

const toneClass: Record<QualityTone, { badge: string; bar: string; text: string }> = {
  good: {
    badge: "border-teal-200 bg-teal-50 text-teal-800",
    bar: "bg-teal-500",
    text: "text-teal-900"
  },
  watch: {
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    bar: "bg-amber-500",
    text: "text-amber-900"
  },
  risk: {
    badge: "border-red-200 bg-red-50 text-red-800",
    bar: "bg-red-500",
    text: "text-red-900"
  }
};

const countSeriesValues = (series: Array<{ value: number | null }>) => series.filter((item) => isNumber(item.value)).length;

const formatProviderType = (provider: StockDataProviderMetadata) => {
  if (provider.type === "mock") return "예시 데이터";
  if (provider.type === "hybrid") return "혼합 데이터";
  return "외부 데이터";
};

function buildMetricChecks(stock: StockData): MetricCheck[] {
  const { metrics } = stock;

  return [
    { label: "Trailing PER", value: metrics.per },
    { label: "PBR", value: metrics.pbr },
    { label: "PSR", value: metrics.psr },
    { label: "ROE", value: metrics.roe },
    { label: "영업이익률", value: metrics.operatingMargin },
    { label: "순이익률", value: metrics.netMargin },
    { label: "매출 성장률 YoY", value: metrics.revenueGrowthYoY },
    { label: "EPS 성장률 YoY", value: metrics.epsGrowthYoY },
    { label: "FCF Yield", value: metrics.fcfYield },
    { label: "부채비율", value: metrics.debtToEquity },
    { label: "이자보상배율", value: metrics.interestCoverage },
    { label: "영업현금흐름", value: metrics.operatingCashFlow },
    { label: "FCF", value: metrics.freeCashFlow },
    { label: "Forward PER", value: metrics.forwardPer, optional: true }
  ];
}

function buildNotes({
  missingRequired,
  hasForwardPer,
  provider,
  annualValueCount,
  quarterlyValueCount,
  pricePointCount,
  stockNotes
}: {
  missingRequired: string[];
  hasForwardPer: boolean;
  provider: StockDataProviderMetadata;
  annualValueCount: number;
  quarterlyValueCount: number;
  pricePointCount: number;
  stockNotes: string[];
}) {
  const notes: string[] = [];

  if (missingRequired.length > 0) {
    notes.push(`데이터 없음: ${missingRequired.slice(0, 5).join(", ")}${missingRequired.length > 5 ? " 외" : ""}`);
  }
  if (provider.type === "mock") {
    notes.push("예시 데이터는 실제 투자 판단용으로 사용하면 안 됩니다.");
  } else {
    notes.push(`${provider.name} 응답을 정규화해 표시하므로 일부 지표는 제공되지 않을 수 있습니다.`);
  }
  stockNotes.forEach((note) => notes.push(note));
  if (hasForwardPer) {
    notes.push("Forward PER는 예상 이익 기준이라 실적 전망 변화에 민감합니다.");
  }
  if (annualValueCount < 8) {
    notes.push("연간 재무 추이가 짧아 장기 흐름 해석은 보수적으로 봐야 합니다.");
  }
  if (quarterlyValueCount === 0) {
    notes.push("분기 재무 데이터가 없어 최근 변화 감지는 제한적입니다.");
  }
  if (pricePointCount === 0) {
    notes.push("주가 시계열 데이터가 없어 가격 흐름 검증은 제한적입니다.");
  }

  return notes;
}

export function DataQualitySection({ stock, provider }: DataQualitySectionProps) {
  const metricChecks = buildMetricChecks(stock);
  const requiredMetrics = metricChecks.filter((metric) => !metric.optional);
  const availableRequired = requiredMetrics.filter((metric) => isNumber(metric.value));
  const missingRequired = requiredMetrics.filter((metric) => !isNumber(metric.value)).map((metric) => metric.label);
  const hasForwardPer = isNumber(stock.metrics.forwardPer);
  const annualValueCount =
    countSeriesValues(stock.historical.revenue) +
    countSeriesValues(stock.historical.operatingIncome) +
    countSeriesValues(stock.historical.freeCashFlow) +
    countSeriesValues(stock.historical.per);
  const quarterlyValueCount = stock.historical.quarterly
    ? countSeriesValues(stock.historical.quarterly.revenue) +
      countSeriesValues(stock.historical.quarterly.operatingIncome) +
      countSeriesValues(stock.historical.quarterly.freeCashFlow) +
      countSeriesValues(stock.historical.quarterly.per)
    : 0;
  const pricePointCount = stock.historical.price?.length ?? 0;
  const metricFillRate = Math.round((availableRequired.length / requiredMetrics.length) * 100);
  const historyScore = Math.min(20, Math.round((annualValueCount / 20) * 12) + Math.round((quarterlyValueCount / 20) * 8));
  const priceScore = pricePointCount > 0 ? 5 : 0;
  const rawQualityScore = Math.min(100, Math.round(metricFillRate * 0.75 + historyScore + priceScore));
  const qualityScore = provider.type === "mock" ? Math.min(rawQualityScore, 70) : rawQualityScore;
  const tone: QualityTone = qualityScore >= 85 ? "good" : qualityScore >= 65 ? "watch" : "risk";
  const toneLabel = tone === "good" ? "높음" : tone === "watch" ? "보통" : "주의";
  const notes = buildNotes({
    missingRequired,
    hasForwardPer,
    provider,
    annualValueCount,
    quarterlyValueCount,
    pricePointCount,
    stockNotes: stock.dataQualityNotes ?? []
  });
  const summaryItems = [
    {
      label: "지표 채움률",
      value: `${availableRequired.length}/${requiredMetrics.length}`,
      description: `${metricFillRate}%의 핵심 지표를 점수 계산에 사용할 수 있습니다.`
    },
    {
      label: "시계열 범위",
      value: `${annualValueCount + quarterlyValueCount}개`,
      description: `연간 ${annualValueCount}개, 분기 ${quarterlyValueCount}개 재무 포인트를 확인했습니다.`
    },
    {
      label: "데이터 성격",
      value: formatProviderType(provider),
      description: provider.attribution
    },
    {
      label: "예상치 포함",
      value: hasForwardPer ? "포함" : "제한",
      description: hasForwardPer ? "Forward PER를 별도 예상치로 표시합니다." : "Forward PER 제공이 제한됩니다."
    }
  ];

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Data Confidence</p>
            <h2 className="mt-1 text-xl font-bold text-ink">데이터 신뢰도 점검</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              점수 계산에 쓰인 지표의 채움률과 시계열 범위를 확인해 해석 강도를 조절합니다.
            </p>
          </div>
          <span className={`w-fit rounded-md border px-3 py-1 text-xs font-bold ${toneClass[tone].badge}`}>
            해석 신뢰도 {toneLabel}
          </span>
        </div>
      </div>

      <div className="p-5">
        <div>
          <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-500">
            <span>데이터 품질 점수</span>
            <span className={`tabular-nums ${toneClass[tone].text}`}>{qualityScore}/100</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-slate-100">
            <div className={`h-2 rounded-full ${toneClass[tone].bar}`} style={{ width: `${qualityScore}%` }} />
          </div>
        </div>

        <div className="mt-5 grid divide-y divide-slate-100 overflow-hidden rounded-md border border-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          {summaryItems.map((item) => (
            <div key={item.label} className="px-4 py-3">
              <p className="text-xs font-bold text-slate-500">{item.label}</p>
              <p className="mt-1 text-lg font-black tabular-nums text-ink">{item.value}</p>
              <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">{item.description}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <p className="text-xs font-bold uppercase tracking-normal text-slate-500">해석 메모</p>
          <div className="mt-2 grid gap-2 text-sm font-semibold leading-6 text-slate-600 sm:grid-cols-2">
            {notes.map((note) => (
              <p key={note} className="border-l-2 border-slate-300 pl-3">
                {note}
              </p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
