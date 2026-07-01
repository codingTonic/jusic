import { compactNumber, currency, percent } from "@/lib/format";
import {
  getBidAskSpreadPercent,
  getEtfDataCoverage,
  getEtfSignalTone,
  getNavGapPercent,
  getTopHoldingConcentration,
  type EtfSignalTone
} from "@/lib/etfAnalysis";
import type { StockData } from "@/types/stock";

interface EtfAnalysisSectionProps {
  stock: StockData;
  assetTypeLabel: string;
}

const toneClasses: Record<EtfSignalTone, string> = {
  positive: "border-teal-200 bg-teal-50 text-teal-900",
  neutral: "border-blue-200 bg-blue-50 text-blue-900",
  warning: "border-red-200 bg-red-50 text-red-900",
  empty: "border-slate-200 bg-slate-50 text-slate-700"
};

const toneBadgeClasses: Record<EtfSignalTone, string> = {
  positive: "border-teal-200 bg-white text-teal-700",
  neutral: "border-blue-200 bg-white text-blue-700",
  warning: "border-red-200 bg-white text-red-700",
  empty: "border-slate-200 bg-white text-slate-500"
};

const toneLabel: Record<EtfSignalTone, string> = {
  positive: "양호",
  neutral: "보통",
  warning: "확인",
  empty: "데이터 없음"
};

function formatPercentValue(value: number | null | undefined, digits = 1) {
  return percent(typeof value === "number" ? value : null, digits);
}

function absPercent(value: number | null) {
  return value === null ? null : Math.abs(value);
}

export function EtfAnalysisSection({ stock, assetTypeLabel }: EtfAnalysisSectionProps) {
  const profile = stock.etfProfile;
  const topConcentration = getTopHoldingConcentration(profile);
  const spread = getBidAskSpreadPercent(profile, stock.price);
  const navGap = getNavGapPercent(profile, stock.price);
  const coverage = getEtfDataCoverage(profile);
  const allocation = [
    { label: "주식", value: profile?.stockPosition ?? null },
    { label: "채권", value: profile?.bondPosition ?? null },
    { label: "현금", value: profile?.cashPosition ?? null },
    { label: "기타", value: profile?.otherPosition ?? null }
  ].filter((item) => typeof item.value === "number");
  const topHoldings = profile?.topHoldings ?? [];
  const sectorWeightings = profile?.sectorWeightings ?? [];

  const metricCards = [
    {
      label: "운용보수",
      value: formatPercentValue(profile?.expenseRatio, 2),
      note: "매년 빠지는 비용입니다. 장기 보유라면 낮을수록 유리합니다.",
      tone: getEtfSignalTone("expense", profile?.expenseRatio ?? null)
    },
    {
      label: "순자산 규모",
      value: compactNumber(profile?.totalAssets ?? null, stock.currency),
      note: "상품 규모입니다. 너무 작으면 거래량과 운용 지속성을 함께 확인해야 합니다.",
      tone: getEtfSignalTone("assets", profile?.totalAssets ?? null)
    },
    {
      label: "거래 스프레드",
      value: formatPercentValue(spread, 2),
      note: "살 때와 팔 때 가격 차이입니다. 낮을수록 매매 비용 부담이 작습니다.",
      tone: getEtfSignalTone("spread", spread)
    },
    {
      label: "상위 10종목 집중도",
      value: formatPercentValue(topConcentration, 1),
      note: "ETF가 일부 종목에 쏠렸는지 봅니다. 높으면 분산 효과가 약해질 수 있습니다.",
      tone: getEtfSignalTone("concentration", topConcentration)
    },
    {
      label: "분배금 수익률",
      value: formatPercentValue(profile?.dividendYield, 2),
      note: "배당형 성격을 볼 때 참고합니다. 높다고 무조건 좋은 것은 아닙니다.",
      tone: profile?.dividendYield === null || profile?.dividendYield === undefined ? "empty" : "neutral"
    },
    {
      label: "NAV 괴리",
      value: formatPercentValue(navGap, 2),
      note: "순자산가치 대비 시장 가격 차이입니다. 괴리가 크면 체결 가격을 더 확인하세요.",
      tone: navGap === null ? "empty" : absPercent(navGap)! <= 0.005 ? "positive" : absPercent(navGap)! <= 0.02 ? "neutral" : "warning"
    }
  ] satisfies Array<{
    label: string;
    value: string;
    note: string;
    tone: EtfSignalTone;
  }>;

  return (
    <section className="space-y-4">
      <div className="overflow-hidden rounded-lg border border-violet-200 bg-white shadow-card">
        <div className="border-b border-violet-100 bg-violet-50/70 px-5 py-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-normal text-violet-700">ETF Detail Check</p>
              <h2 className="mt-1 text-xl font-bold text-ink">{assetTypeLabel} 전용 분석</h2>
            </div>
            <span className="w-fit rounded-md border border-violet-200 bg-white px-3 py-1 text-xs font-bold text-violet-800">
              데이터 {coverage.available}/{coverage.total}
            </span>
          </div>
        </div>

        <div className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.45fr)]">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {metricCards.map((item) => (
              <article key={item.label} className={`rounded-md border p-4 ${toneClasses[item.tone]}`}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-black text-ink">{item.label}</p>
                  <span className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-bold ${toneBadgeClasses[item.tone]}`}>
                    {toneLabel[item.tone]}
                  </span>
                </div>
                <p className="mt-3 text-2xl font-black tabular-nums text-ink">{item.value}</p>
                <p className="mt-2 text-xs font-semibold leading-5 text-slate-600">{item.note}</p>
              </article>
            ))}
          </div>

          <aside className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-black text-ink">상품 정보</h3>
            <div className="mt-3 grid gap-3 text-sm">
              <div>
                <p className="text-xs font-bold text-muted">운용사</p>
                <p className="mt-1 font-bold text-ink">{profile?.family ?? "데이터 없음"}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-muted">카테고리</p>
                <p className="mt-1 font-bold text-ink">{profile?.category ?? "데이터 없음"}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-muted">설정일</p>
                <p className="mt-1 font-bold tabular-nums text-ink">{profile?.fundInceptionDate ?? "데이터 없음"}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-muted">NAV</p>
                <p className="mt-1 font-bold tabular-nums text-ink">{currency(profile?.navPrice ?? null, stock.currency)}</p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.55fr)]">
        <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
          <div className="border-b border-line bg-slate-50/70 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Top Holdings</p>
            <h3 className="mt-1 text-lg font-bold text-ink">상위 보유 종목</h3>
          </div>
          {topHoldings.length > 0 ? (
            <div className="grid gap-3 p-5">
              {topHoldings.map((holding) => (
                <div key={`${holding.symbol}-${holding.name}`} className="rounded-md border border-slate-200 bg-white p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-black text-ink">{holding.symbol}</p>
                      <p className="mt-0.5 truncate text-xs font-semibold text-slate-500">{holding.name}</p>
                    </div>
                    <p className="shrink-0 font-black tabular-nums text-slate-900">{formatPercentValue(holding.weightPercent, 2)}</p>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.min(100, holding.weightPercent * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-sm font-semibold leading-6 text-slate-500">
              상위 보유 종목 데이터가 제공되지 않았습니다. ETF 운용사 페이지나 공식 투자설명서에서 최신 구성 종목을 함께 확인하세요.
            </div>
          )}
        </section>

        <div className="grid gap-4">
          <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
            <div className="border-b border-line bg-slate-50/70 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-normal text-muted">Sector Weight</p>
              <h3 className="mt-1 text-lg font-bold text-ink">섹터 비중</h3>
            </div>
            {sectorWeightings.length > 0 ? (
              <div className="grid gap-3 p-5">
                {sectorWeightings.map((sector) => (
                  <div key={sector.sector}>
                    <div className="flex items-center justify-between gap-3 text-sm font-bold">
                      <span className="text-slate-700">{sector.sector}</span>
                      <span className="tabular-nums text-ink">{formatPercentValue(sector.weightPercent, 1)}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, sector.weightPercent * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 text-sm font-semibold leading-6 text-slate-500">
                섹터 비중 데이터가 없습니다. 테마형 ETF는 특정 섹터 쏠림이 강할 수 있습니다.
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
            <div className="border-b border-line bg-slate-50/70 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-normal text-muted">Asset Mix</p>
              <h3 className="mt-1 text-lg font-bold text-ink">자산 배분</h3>
            </div>
            {allocation.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 p-5">
                {allocation.map((item) => (
                  <div key={item.label} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                    <p className="text-xs font-bold text-muted">{item.label}</p>
                    <p className="mt-1 text-lg font-black tabular-nums text-ink">{formatPercentValue(item.value, 1)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-5 text-sm font-semibold leading-6 text-slate-500">자산 배분 데이터가 없습니다.</div>
            )}
          </section>
        </div>
      </div>

      {coverage.missingLabels.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold leading-6 text-amber-900">
          제공되지 않은 ETF 데이터: {coverage.missingLabels.join(", ")}. 데이터가 비어 있는 항목은 점수화하지 않고 참고 항목으로만 표시합니다.
        </div>
      ) : null}
    </section>
  );
}
