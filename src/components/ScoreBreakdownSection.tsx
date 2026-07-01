import type { ScoreBreakdownItem, ScoringResult } from "@/types/stock";

interface ScoreBreakdownSectionProps {
  scoring: ScoringResult;
}

const toneClassMap: Record<ScoreBreakdownItem["tone"], { border: string; bg: string; text: string; bar: string }> = {
  positive: {
    border: "border-teal-200",
    bg: "bg-teal-50",
    text: "text-teal-800",
    bar: "bg-teal-600"
  },
  negative: {
    border: "border-red-200",
    bg: "bg-red-50",
    text: "text-red-800",
    bar: "bg-red-600"
  },
  neutral: {
    border: "border-slate-200",
    bg: "bg-slate-50",
    text: "text-slate-700",
    bar: "bg-blue-600"
  }
};

const formatNumber = (value: number) => (Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1));

const formatSignedImpact = (impact: number) => `${impact > 0 ? "+" : ""}${formatNumber(impact)}점`;

function ComponentContributionRow({ item }: { item: ScoreBreakdownItem }) {
  const tone = toneClassMap[item.tone];
  const maxImpact = item.maxImpact ?? 100;
  const width = Math.max(0, Math.min(100, (item.impact / maxImpact) * 100));

  return (
    <div className="border-b border-slate-100 py-3 last:border-b-0">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-ink">{item.label}</p>
            <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${tone.border} ${tone.bg} ${tone.text}`}>
              {item.value}
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">{item.description}</p>
        </div>
        <p className="shrink-0 text-sm font-bold tabular-nums text-ink">
          {formatNumber(item.impact)} / {formatNumber(maxImpact)}점
        </p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200/70">
        <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function ImpactRow({ item }: { item: ScoreBreakdownItem }) {
  const tone = toneClassMap[item.tone];

  return (
    <div className={`rounded-md border px-4 py-3 ${tone.border} ${tone.bg}`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-ink">{item.label}</p>
            <span className="rounded-md border border-white/80 bg-white/80 px-2 py-0.5 text-xs font-bold text-slate-600">
              {item.value}
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">{item.description}</p>
        </div>
        <p className={`shrink-0 text-sm font-black tabular-nums ${tone.text}`}>{formatSignedImpact(item.impact)}</p>
      </div>
    </div>
  );
}

export function ScoreBreakdownSection({ scoring }: ScoreBreakdownSectionProps) {
  const breakdown = scoring.scoreBreakdown;

  if (!breakdown) {
    return null;
  }

  return (
    <section className="space-y-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-normal text-muted">Score Explanation</p>
        <h2 className="mt-1 text-xl font-bold text-ink">점수 분해 설명</h2>
        <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">
          최종 점수가 어떤 항목에서 올라가고 내려갔는지 규칙 기반 산식 그대로 풀어 보여줍니다.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-white p-5 shadow-card">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-normal text-muted">Attractiveness</p>
              <h3 className="mt-1 text-base font-bold text-ink">투자 매력도 구성</h3>
            </div>
            <p className="rounded-md border border-teal-200 bg-teal-50 px-3 py-1 text-sm font-black tabular-nums text-teal-800">
              {breakdown.attractiveness.finalScore}점
            </p>
          </div>
          <div className="mt-3">
            {breakdown.attractiveness.items.map((item) => (
              <ComponentContributionRow key={item.label} item={item} />
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-white p-5 shadow-card">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-normal text-muted">Risk Adjustment</p>
              <h3 className="mt-1 text-base font-bold text-ink">위험도 조정</h3>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold text-slate-500">기본 {breakdown.risk.baseScore}점</p>
              <p className="mt-1 rounded-md border border-red-200 bg-red-50 px-3 py-1 text-sm font-black tabular-nums text-red-800">
                최종 {breakdown.risk.finalScore}점
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-3">
            {breakdown.risk.items.map((item) => (
              <ImpactRow key={`${item.label}-${item.impact}`} item={item} />
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-line bg-white p-5 shadow-card">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Metric Impact</p>
            <h3 className="mt-1 text-base font-bold text-ink">주요 지표 영향</h3>
          </div>
          <p className="text-xs font-semibold text-slate-500">중립 기준 대비 매력도 점수에 준 영향입니다.</p>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {breakdown.attractiveness.metricImpacts.map((item) => (
            <ImpactRow key={`${item.label}-${item.value}`} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
