import { compactNumber, percent, ratio } from "@/lib/format";
import type { ScoringResult, StockData } from "@/types/stock";

interface RatingChangeGuardrailsProps {
  stock: StockData;
  scoring: ScoringResult;
}

type Tone = "safe" | "watch" | "risk" | "neutral";

interface MetricTrigger {
  label: string;
  current: string;
  criterion: string;
  detail: string;
  tone: Tone;
  progress: number;
}

interface MetricGuide {
  meaning: string;
  goodFlow: string;
  caution: string;
  beginnerNote: string;
}

const toneClass: Record<Tone, { badge: string; bar: string; border: string }> = {
  safe: {
    badge: "border-teal-200 bg-teal-50 text-teal-800",
    bar: "bg-teal-500",
    border: "border-teal-100 bg-teal-50/40"
  },
  watch: {
    badge: "border-amber-200 bg-amber-50 text-amber-800",
    bar: "bg-amber-500",
    border: "border-amber-100 bg-amber-50/40"
  },
  risk: {
    badge: "border-red-200 bg-red-50 text-red-800",
    bar: "bg-red-500",
    border: "border-red-100 bg-red-50/40"
  },
  neutral: {
    badge: "border-slate-200 bg-slate-50 text-slate-700",
    bar: "bg-slate-400",
    border: "border-slate-200 bg-slate-50/60"
  }
};

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

const signedScore = (value: number) => `${value > 0 ? "+" : ""}${value}점`;

const formatPointGap = (value: number) => `${Math.max(0, Math.ceil(value))}점`;

function formatQualityCandidateSummary(attractivenessGap: number, riskGap: number) {
  const requirements: string[] = [];

  if (attractivenessGap > 0) {
    requirements.push(`매력도 ${formatPointGap(attractivenessGap)} 상승`);
  }
  if (riskGap > 0) {
    requirements.push(`위험도 ${formatPointGap(riskGap)} 하락`);
  }

  return requirements.length > 0
    ? `우량 후보가 되려면 ${requirements.join(", ")}이 필요합니다.`
    : "우량 후보 조건을 충족하고 있습니다.";
}

const percentGap = (value: number) => percent(Math.max(0, value));

const metricStateText: Record<Tone, string> = {
  safe: "안정",
  watch: "관찰",
  risk: "주의",
  neutral: "데이터 없음"
};

const metricGuideByLabel: Record<string, MetricGuide> = {
  "매출 성장률 YoY": {
    meaning: "작년 같은 기간보다 매출이 얼마나 늘었는지 보는 성장성 지표입니다.",
    goodFlow: "두 자릿수 성장률이 여러 기간 이어지면 제품 수요나 시장 점유율이 좋아지는 흐름으로 볼 수 있습니다.",
    caution: "0% 아래로 내려가면 매출이 줄고 있다는 뜻이라 성장성 점수에 부담이 됩니다.",
    beginnerNote: "기저효과로 한 번만 크게 튄 성장률은 착시일 수 있어 분기별 추세와 함께 봐야 합니다."
  },
  영업이익률: {
    meaning: "매출에서 원가와 영업비용을 뺀 뒤 얼마나 이익으로 남는지 보는 본업 수익성 지표입니다.",
    goodFlow: "매출이 늘면서 영업이익률도 유지되거나 올라가면 가격 경쟁력과 비용 관리가 모두 좋은 신호입니다.",
    caution: "매출은 늘어도 영업이익률이 빠르게 낮아지면 할인 판매, 원가 상승, 비용 증가를 의심해야 합니다.",
    beginnerNote: "업종마다 평균 이익률이 다릅니다. 반도체, 소프트웨어, 유통업을 같은 기준으로만 비교하면 오해가 생깁니다."
  },
  "Trailing PER": {
    meaning: "주가가 최근 확정 순이익의 몇 배 수준인지 보는 밸류에이션 지표입니다.",
    goodFlow: "이익 성장률이 높은데 PER이 과도하게 높지 않으면 가격 부담이 상대적으로 낮아질 수 있습니다.",
    caution: "PER이 높을수록 앞으로의 성장 기대가 이미 주가에 많이 반영됐을 가능성이 큽니다.",
    beginnerNote: "PER이 낮다고 항상 싼 주식은 아닙니다. 이익 감소나 업황 둔화 위험 때문에 낮게 보일 수도 있습니다."
  },
  "Forward PER": {
    meaning: "주가가 앞으로 예상되는 순이익의 몇 배 수준인지 보는 전망 기반 밸류에이션 지표입니다.",
    goodFlow: "Trailing PER보다 낮아지면 시장이 예상하는 이익 증가가 가격 부담을 일부 낮춰줄 수 있습니다.",
    caution: "전망치가 낮아지면 Forward PER는 빠르게 높아질 수 있어 실적 추정 변화에 민감합니다.",
    beginnerNote: "Forward PER는 확정 실적이 아니라 예상 이익 기준입니다. 애널리스트 전망이 틀리면 해석도 달라집니다."
  },
  PSR: {
    meaning: "주가가 회사 매출의 몇 배 수준인지 보는 지표로, 이익 변동이 큰 기업을 볼 때 자주 씁니다.",
    goodFlow: "매출이 빠르게 늘고 이익률 개선 가능성이 있으면 높은 PSR도 어느 정도 설명될 수 있습니다.",
    caution: "PSR이 높으면 매출 대비 주가 부담이 커서 성장 둔화가 나올 때 조정 위험이 커집니다.",
    beginnerNote: "PSR은 이익을 직접 보지 않습니다. 매출은 커도 이익을 못 내는 회사는 별도로 확인해야 합니다."
  },
  "FCF Yield": {
    meaning: "시가총액 대비 잉여현금흐름이 얼마나 나오는지 보는 현금흐름 기준 매력도입니다.",
    goodFlow: "수치가 높고 꾸준하면 회사가 실제 현금을 잘 만들고 있으며 가격 부담도 낮게 볼 수 있습니다.",
    caution: "2% 아래로 낮으면 현금흐름 대비 주가가 비싸거나 현금 창출력이 약할 수 있습니다.",
    beginnerNote: "성장 투자를 크게 하는 시기에는 일시적으로 낮아질 수 있어 FCF 자체와 투자 규모도 같이 봐야 합니다."
  },
  FCF: {
    meaning: "영업으로 번 현금에서 설비투자 등을 뺀 뒤 회사가 자유롭게 쓸 수 있는 현금입니다.",
    goodFlow: "플러스 FCF가 꾸준하면 배당, 자사주 매입, 부채 상환, 재투자 여력이 생깁니다.",
    caution: "FCF가 계속 음수면 외부 자금 조달이나 차입에 의존할 가능성이 커집니다.",
    beginnerNote: "일시적인 대규모 투자 때문에 음수가 될 수 있습니다. 한 기간만 보지 말고 몇 년 흐름을 봐야 합니다."
  },
  부채비율: {
    meaning: "자기자본 대비 부채가 얼마나 많은지 보는 재무 안정성 지표입니다.",
    goodFlow: "낮게 유지되면 금리 상승이나 경기 둔화 때 버틸 여지가 상대적으로 큽니다.",
    caution: "2배를 넘으면 부채 부담이 커졌다는 신호라 위험도 점수에 불리하게 반영됩니다.",
    beginnerNote: "금융업이나 설비투자가 큰 업종은 구조적으로 높을 수 있어 동종업계와 비교해야 합니다."
  },
  이자보상배율: {
    meaning: "영업이익으로 이자비용을 몇 배나 감당할 수 있는지 보는 지표입니다.",
    goodFlow: "높을수록 이자 지급 부담이 작고, 실적이 흔들려도 버틸 여지가 큽니다.",
    caution: "2배 미만이면 영업이익이 조금만 줄어도 이자 부담이 크게 느껴질 수 있습니다.",
    beginnerNote: "부채가 거의 없으면 값이 매우 높거나 계산이 애매할 수 있어 부채비율과 함께 봐야 합니다."
  }
};

function buildHigherIsBetterTrigger({
  label,
  value,
  good,
  danger,
  criterion,
  formatValue,
  formatGap,
  progressMax
}: {
  label: string;
  value: number | null;
  good: number;
  danger: number;
  criterion: string;
  formatValue: (value: number | null) => string;
  formatGap: (value: number) => string;
  progressMax: number;
}): MetricTrigger {
  if (!isNumber(value)) {
    return {
      label,
      current: "데이터 없음",
      criterion,
      detail: "데이터가 없어 점수 계산에서 보수적으로 처리됩니다.",
      tone: "neutral",
      progress: 0
    };
  }

  if (value >= good) {
    return {
      label,
      current: formatValue(value),
      criterion,
      detail: `좋은 기준보다 ${formatGap(value - good)} 높습니다.`,
      tone: "safe",
      progress: clamp((value / progressMax) * 100)
    };
  }

  if (value >= danger) {
    return {
      label,
      current: formatValue(value),
      criterion,
      detail: `좋은 기준까지 ${formatGap(good - value)} 부족합니다.`,
      tone: "watch",
      progress: clamp((value / progressMax) * 100)
    };
  }

  return {
    label,
    current: formatValue(value),
    criterion,
    detail: `주의 기준보다 ${formatGap(danger - value)} 낮아 점수 하락 요인입니다.`,
    tone: "risk",
    progress: clamp((value / progressMax) * 100)
  };
}

function buildLowerIsBetterTrigger({
  label,
  value,
  good,
  danger,
  criterion,
  formatValue,
  formatGap,
  progressMax
}: {
  label: string;
  value: number | null;
  good: number;
  danger: number;
  criterion: string;
  formatValue: (value: number | null) => string;
  formatGap: (value: number) => string;
  progressMax: number;
}): MetricTrigger {
  if (!isNumber(value)) {
    return {
      label,
      current: "데이터 없음",
      criterion,
      detail: "데이터가 없어 점수 계산에서 보수적으로 처리됩니다.",
      tone: "neutral",
      progress: 0
    };
  }

  if (value <= good) {
    return {
      label,
      current: formatValue(value),
      criterion,
      detail: `좋은 기준보다 ${formatGap(good - value)} 낮습니다.`,
      tone: "safe",
      progress: clamp((value / progressMax) * 100)
    };
  }

  if (value <= danger) {
    return {
      label,
      current: formatValue(value),
      criterion,
      detail: `주의 기준까지 ${formatGap(danger - value)} 남았습니다.`,
      tone: "watch",
      progress: clamp((value / progressMax) * 100)
    };
  }

  return {
    label,
    current: formatValue(value),
    criterion,
    detail: `주의 기준보다 ${formatGap(value - danger)} 높아 위험도에 반영됩니다.`,
    tone: "risk",
    progress: clamp((value / progressMax) * 100)
  };
}

function buildMetricTriggers(stock: StockData): MetricTrigger[] {
  const { metrics, currency } = stock;

  const fcfTrigger: MetricTrigger = (() => {
    if (!isNumber(metrics.freeCashFlow)) {
      return {
        label: "FCF",
        current: "데이터 없음",
        criterion: "0원 미만이면 현금흐름 리스크",
        detail: "데이터가 없어 점수 계산에서 보수적으로 처리됩니다.",
        tone: "neutral",
        progress: 0
      };
    }

    if (metrics.freeCashFlow > 0) {
      return {
        label: "FCF",
        current: compactNumber(metrics.freeCashFlow, currency),
        criterion: "0원 미만이면 현금흐름 리스크",
        detail: "플러스 상태입니다. 0원 아래로 내려가면 현금흐름 점수와 위험도가 불리해집니다.",
        tone: "safe",
        progress: 100
      };
    }

    if (metrics.freeCashFlow === 0) {
      return {
        label: "FCF",
        current: compactNumber(metrics.freeCashFlow, currency),
        criterion: "0원 미만이면 현금흐름 리스크",
        detail: "손익분기 지점입니다. 음수로 전환되면 위험 신호가 켜집니다.",
        tone: "watch",
        progress: 50
      };
    }

    return {
      label: "FCF",
      current: compactNumber(metrics.freeCashFlow, currency),
      criterion: "0원 미만이면 현금흐름 리스크",
      detail: `0원보다 ${compactNumber(Math.abs(metrics.freeCashFlow), currency)} 낮아 위험도에 반영됩니다.`,
      tone: "risk",
      progress: 12
    };
  })();

  return [
    buildHigherIsBetterTrigger({
      label: "매출 성장률 YoY",
      value: metrics.revenueGrowthYoY,
      good: 0.1,
      danger: 0,
      criterion: "10% 이상이면 성장성 양호, 0% 미만이면 감소 신호",
      formatValue: percent,
      formatGap: percentGap,
      progressMax: 0.3
    }),
    buildHigherIsBetterTrigger({
      label: "영업이익률",
      value: metrics.operatingMargin,
      good: 0.2,
      danger: 0.03,
      criterion: "20% 이상이면 수익성 우수, 3% 미만이면 주의",
      formatValue: percent,
      formatGap: percentGap,
      progressMax: 0.3
    }),
    buildLowerIsBetterTrigger({
      label: "Trailing PER",
      value: metrics.per,
      good: 20,
      danger: 30,
      criterion: "30배 초과 시 밸류에이션 위험 신호",
      formatValue: ratio,
      formatGap: (value) => ratio(value),
      progressMax: 50
    }),
    buildLowerIsBetterTrigger({
      label: "Forward PER",
      value: metrics.forwardPer ?? null,
      good: 25,
      danger: 40,
      criterion: "40배 초과 시 예상 이익 대비 가격 부담",
      formatValue: ratio,
      formatGap: (value) => ratio(value),
      progressMax: 60
    }),
    buildLowerIsBetterTrigger({
      label: "PSR",
      value: metrics.psr,
      good: 3,
      danger: 7,
      criterion: "7배 초과 시 매출 대비 가격 부담",
      formatValue: ratio,
      formatGap: (value) => ratio(value),
      progressMax: 12
    }),
    buildHigherIsBetterTrigger({
      label: "FCF Yield",
      value: metrics.fcfYield,
      good: 0.04,
      danger: 0.02,
      criterion: "2% 미만이면 현금흐름 매력 약화",
      formatValue: percent,
      formatGap: percentGap,
      progressMax: 0.06
    }),
    fcfTrigger,
    buildLowerIsBetterTrigger({
      label: "부채비율",
      value: metrics.debtToEquity,
      good: 1,
      danger: 2,
      criterion: "2배 초과 시 재무 안정성 위험 신호",
      formatValue: ratio,
      formatGap: (value) => ratio(value),
      progressMax: 3
    }),
    buildHigherIsBetterTrigger({
      label: "이자보상배율",
      value: metrics.interestCoverage,
      good: 8,
      danger: 2,
      criterion: "2배 미만이면 이자 지급 부담",
      formatValue: ratio,
      formatGap: (value) => ratio(value),
      progressMax: 10
    })
  ];
}

function ScoreRail({
  label,
  value,
  tone,
  markers
}: {
  label: string;
  value: number;
  tone: "attractiveness" | "risk";
  markers: { value: number; label: string }[];
}) {
  const barClass = tone === "attractiveness" ? "bg-teal-500" : "bg-red-500";

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-ink">{label}</p>
        <p className="text-lg font-black tabular-nums text-ink">{value}</p>
      </div>
      <div className="relative mt-4 h-3 rounded-full bg-slate-100">
        <div className={`h-3 rounded-full ${barClass}`} style={{ width: `${clamp(value)}%` }} />
        {markers.map((marker) => (
          <span
            key={`${label}-${marker.value}`}
            className="absolute top-1/2 h-5 w-px -translate-y-1/2 bg-slate-500/70"
            style={{ left: `${marker.value}%` }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between gap-2 text-[11px] font-bold leading-4 text-slate-500">
        <span>0</span>
        <div className="flex flex-1 justify-between">
          {markers.map((marker) => (
            <span key={`${label}-${marker.label}`} className="text-center">
              {marker.label}
            </span>
          ))}
        </div>
        <span>100</span>
      </div>
    </div>
  );
}

function MetricTriggerCard({ trigger }: { trigger: MetricTrigger }) {
  const tone = toneClass[trigger.tone];
  const guide = metricGuideByLabel[trigger.label];

  return (
    <article className={`rounded-lg border p-4 ${tone.border}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-ink">{trigger.label}</h3>
          <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">{trigger.criterion}</p>
        </div>
        <span className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-bold ${tone.badge}`}>
          {metricStateText[trigger.tone]}
        </span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-slate-500">현재 값</p>
          <p className="mt-1 text-lg font-black tabular-nums text-ink">{trigger.current}</p>
        </div>
      </div>
      <div className="mt-3 h-2 rounded-full bg-white/80">
        <div className={`h-2 rounded-full ${tone.bar}`} style={{ width: `${Math.max(6, trigger.progress)}%` }} />
      </div>
      <p className="mt-3 text-xs font-semibold leading-5 text-slate-700">{trigger.detail}</p>
      {guide ? (
        <details className="group mt-4 rounded-md border border-white/80 bg-white/75 text-xs shadow-sm">
          <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 font-bold text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
            <span>지표 설명 보기</span>
            <span className="text-base leading-none text-slate-500 group-open:hidden">+</span>
            <span className="hidden text-base leading-none text-slate-500 group-open:inline">-</span>
          </summary>
          <div className="border-t border-slate-100 px-3 py-3">
            <div className="grid gap-3">
              <div>
                <p className="font-bold text-slate-900">무슨 지표인가요?</p>
                <p className="mt-1 font-semibold leading-5 text-slate-600">{guide.meaning}</p>
              </div>
              <div>
                <p className="font-bold text-teal-800">좋은 흐름</p>
                <p className="mt-1 font-semibold leading-5 text-slate-600">{guide.goodFlow}</p>
              </div>
              <div>
                <p className="font-bold text-red-800">주의할 흐름</p>
                <p className="mt-1 font-semibold leading-5 text-slate-600">{guide.caution}</p>
              </div>
              <div>
                <p className="font-bold text-slate-900">초보자가 흔히 오해하는 점</p>
                <p className="mt-1 font-semibold leading-5 text-slate-600">{guide.beginnerNote}</p>
              </div>
            </div>
          </div>
        </details>
      ) : null}
    </article>
  );
}

export function RatingChangeGuardrails({ stock, scoring }: RatingChangeGuardrailsProps) {
  const triggers = buildMetricTriggers(stock);
  const toQualityCandidateGap = Math.max(0, 75 - scoring.attractivenessScore);
  const toQualityRiskGap = Math.max(0, scoring.riskScore - 45);
  const toHighRiskGap = Math.max(0, 75 - scoring.riskScore);
  const toLowAttractivenessGap = Math.max(0, scoring.attractivenessScore - 44);

  const currentSummary =
    scoring.attractivenessScore >= 75 && scoring.riskScore <= 45
      ? "우량 후보 조건을 충족하고 있습니다."
      : formatQualityCandidateSummary(toQualityCandidateGap, toQualityRiskGap);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Decision Thresholds</p>
          <h2 className="mt-1 text-xl font-bold text-ink">판정이 바뀌는 조건</h2>
        </div>
        <p className="text-sm font-semibold text-slate-600">현재 판정: {scoring.rating}</p>
      </div>

      <div className="rounded-lg border border-line bg-white p-5 shadow-card">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <h3 className="text-lg font-bold text-ink">종합 판정 레일</h3>
            <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
              {currentSummary} 고위험은 위험도 75점 이상, 매력 낮음은 매력도 45점 미만에서 전환됩니다.
            </p>
            <div className="mt-4 grid gap-3 text-sm">
              <div className="rounded-md border border-teal-100 bg-teal-50/70 px-4 py-3">
                <p className="font-bold text-teal-900">우량 후보</p>
                <p className="mt-1 text-xs font-semibold leading-5 text-teal-800">
                  매력도 75점 이상 + 위험도 45점 이하
                </p>
              </div>
              <div className="rounded-md border border-blue-100 bg-blue-50/70 px-4 py-3">
                <p className="font-bold text-blue-900">관찰 후보</p>
                <p className="mt-1 text-xs font-semibold leading-5 text-blue-800">
                  매력도 60점 이상 + 위험도 60점 이하
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-red-100 bg-red-50/70 px-4 py-3">
                  <p className="font-bold text-red-900">고위험 전환</p>
                  <p className="mt-1 text-xs font-semibold leading-5 text-red-800">
                    위험도 {formatPointGap(toHighRiskGap)} 상승 시 고위험권
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="font-bold text-slate-900">매력 낮음 전환</p>
                  <p className="mt-1 text-xs font-semibold leading-5 text-slate-700">
                    매력도 {formatPointGap(toLowAttractivenessGap)} 하락 시 매력 낮음권
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid content-start gap-4">
            <ScoreRail
              label="투자 매력도"
              value={scoring.attractivenessScore}
              tone="attractiveness"
              markers={[
                { value: 45, label: "45 낮음" },
                { value: 60, label: "60 관찰" },
                { value: 75, label: "75 우량" }
              ]}
            />
            <ScoreRail
              label="위험도"
              value={scoring.riskScore}
              tone="risk"
              markers={[
                { value: 45, label: "45 우량" },
                { value: 60, label: "60 관찰" },
                { value: 75, label: "75 고위험" }
              ]}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {triggers.map((trigger) => (
          <MetricTriggerCard key={trigger.label} trigger={trigger} />
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs font-semibold leading-5 text-slate-600 shadow-card">
        이 조건은 현재 앱의 규칙 기반 점수 모델을 설명하기 위한 기준입니다. 업종, 회계 기준, 일회성 비용에 따라 해석은 달라질 수 있습니다.
      </div>
    </section>
  );
}
