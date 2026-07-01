import Link from "next/link";
import { RatingBadge } from "@/components/RatingBadge";
import { compactNumber, percent, ratio } from "@/lib/format";
import type { PeerComparisonResult, PeerComparisonItem } from "@/lib/stockService";

interface PeerComparisonSectionProps {
  comparison: PeerComparisonResult;
}

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

const median = (values: number[]) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
};

const average = (values: number[]) => {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const getValuationPer = (metrics: PeerComparisonItem["stock"]["metrics"]) => metrics.per ?? metrics.forwardPer ?? null;

function getPeerInsight(item: PeerComparisonItem, comparison: PeerComparisonResult) {
  const growthValues = comparison.items.map((peer) => peer.stock.metrics.revenueGrowthYoY).filter(isNumber);
  const perValues = comparison.items.map((peer) => getValuationPer(peer.stock.metrics)).filter(isNumber);
  const fcfYieldValues = comparison.items.map((peer) => peer.stock.metrics.fcfYield).filter(isNumber);
  const growthMedian = median(growthValues);
  const perMedian = median(perValues);
  const fcfYieldMedian = median(fcfYieldValues);
  const { metrics } = item.stock;

  if (
    isNumber(metrics.revenueGrowthYoY) &&
    isNumber(getValuationPer(metrics)) &&
    growthMedian !== null &&
    perMedian !== null &&
    metrics.revenueGrowthYoY >= growthMedian &&
    getValuationPer(metrics)! > perMedian
  ) {
    return "성장성은 비교군 상위권이지만 PER 부담도 함께 봐야 합니다.";
  }

  if (
    isNumber(metrics.revenueGrowthYoY) &&
    isNumber(metrics.fcfYield) &&
    growthMedian !== null &&
    fcfYieldMedian !== null &&
    metrics.revenueGrowthYoY < growthMedian &&
    metrics.fcfYield >= fcfYieldMedian
  ) {
    return "성장성은 낮은 편이지만 현금흐름 매력은 비교군 대비 양호합니다.";
  }

  if (item.scoring.riskScore >= 75) {
    return "위험도가 비교적 높아 가격 부담과 현금흐름을 우선 확인해야 합니다.";
  }

  if (item.scoring.valuationScore >= 70) {
    return "비교군 안에서 가격 부담이 낮은 편입니다.";
  }

  if (item.scoring.cashflowScore >= 80) {
    return "현금흐름 안정성이 강점으로 보입니다.";
  }

  return "성장성, 가격 부담, 현금흐름을 함께 비교해야 합니다.";
}

function ComparisonBar({
  label,
  value,
  averageValue,
  formatValue,
  tone = "positive"
}: {
  label: string;
  value: number | null;
  averageValue: number | null;
  formatValue: (value: number | null) => string;
  tone?: "positive" | "risk";
}) {
  const normalizedValue = isNumber(value) ? Math.max(0, Math.min(100, value)) : 0;
  const barClass = tone === "risk" ? "bg-red-500" : "bg-blue-600";

  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-500">
        <span>{label}</span>
        <span className="tabular-nums text-slate-700">{formatValue(value)}</span>
      </div>
      <div className="relative mt-2 h-2 rounded-full bg-slate-100">
        <div className={`h-2 rounded-full ${barClass}`} style={{ width: `${normalizedValue}%` }} />
        {isNumber(averageValue) ? (
          <span
            className="absolute top-1/2 h-4 w-px -translate-y-1/2 bg-slate-500/70"
            style={{ left: `${Math.max(0, Math.min(100, averageValue))}%` }}
          />
        ) : null}
      </div>
    </div>
  );
}

function PeerCard({ item, comparison }: { item: PeerComparisonItem; comparison: PeerComparisonResult }) {
  const insight = getPeerInsight(item, comparison);
  const href = `/stocks/${encodeURIComponent(item.stock.ticker)}`;
  const peerAdjustment = item.scoring.peerValuationAdjustment;

  return (
    <article className={`rounded-lg border bg-white p-4 shadow-card ${item.isCurrent ? "border-blue-200" : "border-line"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={href} className="text-base font-black text-ink hover:text-blue-700">
              {item.stock.ticker}
            </Link>
            {item.isCurrent ? (
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-800">
                현재 종목
              </span>
            ) : null}
          </div>
          <p className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-slate-600">{item.stock.companyName}</p>
        </div>
        <RatingBadge rating={item.scoring.rating} />
      </div>

      <div className="mt-4 grid gap-3">
        <ComparisonBar
          label="매력도"
          value={item.scoring.attractivenessScore}
          averageValue={average(comparison.items.map((peer) => peer.scoring.attractivenessScore))}
          formatValue={(value) => (isNumber(value) ? `${Math.round(value)}점` : "데이터 없음")}
        />
        <ComparisonBar
          label="위험도"
          value={item.scoring.riskScore}
          averageValue={average(comparison.items.map((peer) => peer.scoring.riskScore))}
          formatValue={(value) => (isNumber(value) ? `${Math.round(value)}점` : "데이터 없음")}
          tone="risk"
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-2">
          <p className="font-bold text-slate-500">성장률</p>
          <p className="mt-1 font-black tabular-nums text-ink">{percent(item.stock.metrics.revenueGrowthYoY)}</p>
        </div>
        <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-2">
          <p className="font-bold text-slate-500">Trailing PER</p>
          <p className="mt-1 font-black tabular-nums text-ink">{ratio(item.stock.metrics.per)}</p>
        </div>
        <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-2">
          <p className="font-bold text-slate-500">Forward PER</p>
          <p className="mt-1 font-black tabular-nums text-ink">{ratio(item.stock.metrics.forwardPer ?? null)}</p>
        </div>
        <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-2">
          <p className="font-bold text-slate-500">FCF Yield</p>
          <p className="mt-1 font-black tabular-nums text-ink">{percent(item.stock.metrics.fcfYield)}</p>
        </div>
      </div>

      {peerAdjustment ? (
        <div
          className={`mt-4 rounded-md border px-3 py-2 ${
            peerAdjustment.delta > 0
              ? "border-teal-100 bg-teal-50/70"
              : peerAdjustment.delta < 0
                ? "border-red-100 bg-red-50/70"
                : "border-slate-200 bg-slate-50/80"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-600">동종업계 상대평가 보정</p>
            <p
              className={`text-sm font-black tabular-nums ${
                peerAdjustment.delta > 0
                  ? "text-teal-800"
                  : peerAdjustment.delta < 0
                    ? "text-red-800"
                    : "text-slate-700"
              }`}
            >
              {peerAdjustment.delta > 0 ? "+" : ""}
              {peerAdjustment.delta}점
            </p>
          </div>
          <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">{peerAdjustment.summary}</p>
        </div>
      ) : null}

      <p className="mt-4 rounded-md border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm font-semibold leading-6 text-slate-700">
        {insight}
      </p>
    </article>
  );
}

export function PeerComparisonSection({ comparison }: PeerComparisonSectionProps) {
  if (comparison.items.length < 2) {
    return (
      <section className="rounded-lg border border-line bg-white p-5 shadow-card">
        <p className="text-xs font-bold uppercase tracking-normal text-muted">Peer Comparison</p>
        <h2 className="mt-1 text-xl font-bold text-ink">동종업계 비교</h2>
        <p className="mt-2 text-xs font-semibold leading-5 text-slate-500">{comparison.basis}</p>
        <p className="mt-3 text-sm font-semibold leading-6 text-slate-600">
          현재 provider에서 비교 가능한 동종업계 데이터가 부족합니다. Yahoo provider를 사용하면 대표 비교군을 더 넓게 불러올 수 있습니다.
        </p>
      </section>
    );
  }

  const avgAttractiveness = average(comparison.items.map((item) => item.scoring.attractivenessScore));
  const avgRisk = average(comparison.items.map((item) => item.scoring.riskScore));

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Peer Comparison</p>
          <h2 className="mt-1 text-xl font-bold text-ink">동종업계 비교</h2>
          <p className="mt-2 text-xs font-semibold leading-5 text-slate-500">{comparison.basis}</p>
        </div>
        <p className="text-sm font-semibold text-slate-600">{comparison.label}</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {comparison.items.map((item) => (
          <PeerCard key={item.stock.ticker} item={item} comparison={comparison} />
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs font-semibold leading-5 text-slate-600 shadow-card">
        막대의 세로 기준선은 비교군 평균입니다. 매력도는 높을수록 좋고, 위험도는 낮을수록 보수적으로 해석됩니다. 밸류에이션 점수는 각 종목을
        나머지 비교군의 Trailing PER, Forward PER 보완값, PSR, FCF Yield, 매출 성장률 중앙값과 비교해 보정합니다. 비교군 평균 매력도는{" "}
        {isNumber(avgAttractiveness) ? `${Math.round(avgAttractiveness)}점` : "데이터 없음"}, 평균 위험도는{" "}
        {isNumber(avgRisk) ? `${Math.round(avgRisk)}점` : "데이터 없음"}입니다.
      </div>
    </section>
  );
}
