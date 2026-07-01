import { percent } from "@/lib/format";
import { buildScoreBacktest } from "@/lib/scoreBacktest";
import type { PeerComparisonResult } from "@/lib/stockService";

interface ScoreBacktestSectionProps {
  comparison: PeerComparisonResult;
  currentTicker: string;
}

const formatCorrelation = (value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "데이터 없음";
  return value.toFixed(2);
};

const getCorrelationLabel = (value: number | null) => {
  if (value === null) return "검증 부족";
  if (value >= 0.35) return "같은 방향";
  if (value <= -0.35) return "반대 방향";
  return "약함";
};

const getCorrelationClass = (value: number | null) => {
  if (value === null) return "border-slate-200 bg-slate-50 text-slate-700";
  if (value >= 0.35) return "border-teal-200 bg-teal-50 text-teal-800";
  if (value <= -0.35) return "border-red-200 bg-red-50 text-red-800";
  return "border-amber-200 bg-amber-50 text-amber-800";
};

export function ScoreBacktestSection({ comparison, currentTicker }: ScoreBacktestSectionProps) {
  const result = buildScoreBacktest(
    comparison.items.map((item) => ({
      ticker: item.stock.ticker,
      companyName: item.stock.companyName,
      attractivenessScore: item.scoring.attractivenessScore,
      riskScore: item.scoring.riskScore,
      rating: item.scoring.rating,
      priceHistory: item.stock.historical.price
    })),
    currentTicker
  );
  const current = result.currentSample;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Score Validation</p>
            <h2 className="mt-1 text-xl font-bold text-ink">점수 산식 간이 검증</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              현재 산식으로 비교군을 채점한 뒤 최근 가격 성과와 같은 방향인지 확인합니다.
            </p>
          </div>
          <span className={`w-fit rounded-md border px-3 py-1 text-xs font-bold ${getCorrelationClass(result.scoreReturnCorrelation)}`}>
            {getCorrelationLabel(result.scoreReturnCorrelation)}
          </span>
        </div>
      </div>

      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-bold text-muted">검증 샘플</p>
            <p className="mt-1 text-xl font-black tabular-nums text-ink">
              {result.dataCoverage.usableSamples}/{result.dataCoverage.totalSamples}
            </p>
            <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">{comparison.label} 기준입니다.</p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-bold text-muted">점수-성과 상관</p>
            <p className="mt-1 text-xl font-black tabular-nums text-ink">{formatCorrelation(result.scoreReturnCorrelation)}</p>
            <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">1에 가까울수록 점수와 성과가 같은 방향입니다.</p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-bold text-muted">현재 종목 성과</p>
            <p className={`mt-1 text-xl font-black tabular-nums ${current && current.returnPercent >= 0 ? "text-teal-700" : "text-red-700"}`}>
              {current ? percent(current.returnPercent) : "데이터 없음"}
            </p>
            <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
              {current ? `성과 순위 ${current.returnRank}/${result.samples.length}` : "가격 히스토리가 부족합니다."}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-bold text-muted">현재 종목 낙폭</p>
            <p className="mt-1 text-xl font-black tabular-nums text-red-700">
              {current ? percent(current.maxDrawdownPercent) : "데이터 없음"}
            </p>
            <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
              {current ? `점수 순위 ${current.scoreRank}/${comparison.items.length}` : result.periodLabel}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-bold text-ink">점수 구간별 최근 성과</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {result.bandSummaries.map((band) => (
                <article key={band.id} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-ink">{band.label}</p>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500">{band.count}개 종목</p>
                    </div>
                    <p className={`shrink-0 text-lg font-black tabular-nums ${(band.averageReturnPercent ?? 0) >= 0 ? "text-teal-700" : "text-red-700"}`}>
                      {percent(band.averageReturnPercent)}
                    </p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold text-slate-600">
                    <p>승률 {percent(band.winRatePercent)}</p>
                    <p>평균 낙폭 {percent(band.averageMaxDrawdownPercent)}</p>
                    <p>평균 점수 {band.averageScore === null ? "데이터 없음" : `${band.averageScore.toFixed(0)}점`}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-bold text-ink">비교군 샘플</h3>
            {result.samples.length > 0 ? (
              <div className="mt-4 grid gap-2">
                {result.samples.slice(0, 6).map((sample) => (
                  <div key={sample.ticker} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-black text-ink">{sample.ticker}</p>
                        <p className="mt-0.5 truncate text-xs font-semibold text-slate-500">{sample.companyName}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-black tabular-nums text-ink">{sample.attractivenessScore}점</p>
                        <p className={`mt-0.5 text-xs font-bold tabular-nums ${sample.returnPercent >= 0 ? "text-teal-700" : "text-red-700"}`}>
                          {percent(sample.returnPercent)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs font-semibold leading-5 text-slate-500">
                가격 히스토리가 있는 비교군이 부족합니다.
              </p>
            )}
          </section>
        </div>

        <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-normal text-amber-800">해석 한계</p>
          <ul className="mt-2 grid gap-1.5 text-xs font-semibold leading-5 text-amber-900">
            {result.limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
