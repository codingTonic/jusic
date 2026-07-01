import Link from "next/link";
import { notFound } from "next/navigation";
import { DataQualitySection } from "@/components/DataQualitySection";
import { Disclaimer } from "@/components/Disclaimer";
import { MetricTable } from "@/components/MetricTable";
import { MonitoringChecklistSection } from "@/components/MonitoringChecklistSection";
import { RatingBadge } from "@/components/RatingBadge";
import { PeerComparisonSection } from "@/components/PeerComparisonSection";
import { ScoreBacktestSection } from "@/components/ScoreBacktestSection";
import { ScoreBreakdownSection } from "@/components/ScoreBreakdownSection";
import { ScoreCard } from "@/components/ScoreCard";
import { SignalList } from "@/components/SignalList";
import { StockChart } from "@/components/StockChart";
import { compactNumber, currency } from "@/lib/format";
import { getCurrentPeerComparisonItem, getPeerComparison, getStockDetail } from "@/lib/stockService";
import { AiAnalysisSection } from "@/components/AiAnalysisSection";
import { AiPriceScenarioSection } from "@/components/AiPriceScenarioSection";
import { EtfAnalysisSection } from "@/components/EtfAnalysisSection";
import { FinancialTrendSection } from "@/components/FinancialTrendSection";
import { InvestmentDebateCourt } from "@/components/stocks/InvestmentDebateCourt";
import { RatingChangeGuardrails } from "@/components/RatingChangeGuardrails";
import { ValuationFrameworkSection } from "@/components/ValuationFrameworkSection";
import { WatchlistButton } from "@/components/WatchlistButton";
import { StockSearch } from "@/components/StockSearch";
import { getAssetType, getAssetTypeLabel, isFundLikeAsset } from "@/lib/assetType";
import { getValuationFramework } from "@/lib/valuationFramework";

interface StockPageProps {
  params: {
    ticker: string;
  };
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: StockPageProps) {
  const result = await getStockDetail(params.ticker);

  return {
    title: result ? `${result.stock.ticker} 종목 건강진단` : "종목 건강진단",
    description: result ? `${result.stock.companyName} 재무지표 기반 진단` : "재무지표 기반 종목 진단"
  };
}

export default async function StockPage({ params }: StockPageProps) {
  const result = await getStockDetail(decodeURIComponent(params.ticker));

  if (!result) {
    notFound();
  }

  const { stock, scoring: baseScoring, provider } = result;
  const peerComparison = await getPeerComparison(stock);
  const currentPeerItem = getCurrentPeerComparisonItem(peerComparison);
  const scoring = currentPeerItem?.scoring ?? baseScoring;
  const valuationFramework = getValuationFramework(stock);
  const isFundAsset = isFundLikeAsset(stock);
  const assetTypeLabel = getAssetTypeLabel(getAssetType(stock));
  const scoreSpread = scoring.attractivenessScore - scoring.riskScore;
  const sizeStat = isFundAsset
    ? { label: "순자산", value: compactNumber(stock.etfProfile?.totalAssets ?? null, stock.currency) }
    : { label: "시가총액", value: compactNumber(stock.marketCap, stock.currency) };
  const profileLine = isFundAsset
    ? [stock.etfProfile?.category, stock.etfProfile?.legalType].filter(Boolean).join(" · ") || `${assetTypeLabel} 상품`
    : `${stock.sector} · ${stock.industry}`;
  const headerStats = [
    { label: "현재가", value: currency(stock.price, stock.currency) },
    sizeStat,
    { label: "상품 유형", value: assetTypeLabel },
    { label: "데이터 기준일", value: stock.dataDate },
    { label: "데이터 유형", value: provider.type === "mock" ? "Mock 예시" : "실시간 시세" }
  ];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/" className="text-sm font-bold text-slate-600 transition hover:text-blue-700">
            ← 검색으로 돌아가기
          </Link>
          <Link
            href="/portfolio"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            내 포트폴리오
          </Link>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-start lg:max-w-2xl">
          <span className="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
            {provider.type === "mock" ? "예시 데이터" : provider.name}
          </span>
          <div className="w-full sm:flex-1">
            <StockSearch variant="compact" />
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
        <div className="flex flex-col gap-6 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1 text-sm font-bold text-slate-700">
                {stock.ticker}
              </span>
              <span className="text-sm font-bold text-muted">{stock.exchange}</span>
            </div>
            <div className="mt-3">
              <h1 className="max-w-4xl text-3xl font-bold tracking-normal text-ink sm:text-4xl">{stock.companyName}</h1>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {isFundAsset ? (
                <span className="inline-flex items-center rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-800">
                  {assetTypeLabel} 분석 모드
                </span>
              ) : (
                <RatingBadge rating={scoring.rating} />
              )}
              <WatchlistButton ticker={stock.ticker} />
            </div>
            <p className="mt-4 max-w-3xl text-sm font-semibold leading-6 text-muted">
              {profileLine}
            </p>
            <p className="mt-2 text-xs font-bold text-slate-500">
              Data provider: {provider.name} · {provider.attribution}
            </p>
          </div>
          <div className="grid w-full gap-2 sm:grid-cols-2 lg:max-w-xl">
            {headerStats.map((stat) => (
              <div key={stat.label} className="rounded-md border border-slate-200 bg-slate-50/80 px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-normal text-muted">{stat.label}</p>
                <p className="mt-1 truncate text-lg font-bold tabular-nums text-ink">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {isFundAsset ? (
        <>
          <section className="overflow-hidden rounded-lg border border-violet-200 bg-white shadow-card">
            <div className="border-b border-violet-100 bg-violet-50/70 px-5 py-4">
              <p className="text-xs font-bold uppercase tracking-normal text-violet-700">ETF 분석 모드</p>
              <h2 className="mt-1 text-xl font-bold text-ink">{assetTypeLabel}는 기업 건강진단에서 제외됩니다.</h2>
            </div>
            <div className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(280px,0.95fr)]">
              <div>
                <p className="text-sm font-semibold leading-6 text-slate-700">{scoring.explanation}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs font-bold text-slate-500">포트폴리오 반영</p>
                    <p className="mt-1 text-sm font-bold leading-5 text-ink">평가금액, 손익, 비중 계산에는 포함됩니다.</p>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs font-bold text-slate-500">진단 제외</p>
                    <p className="mt-1 text-sm font-bold leading-5 text-ink">기업 위험도 TOP 3와 재무 체크리스트에서는 제외됩니다.</p>
                  </div>
                </div>
              </div>
              <div className="rounded-md border border-violet-100 bg-violet-50/60 p-4">
                <h3 className="text-sm font-bold text-violet-950">ETF 전용 분석에서 봐야 할 항목</h3>
                <ul className="mt-3 grid gap-2 text-sm font-semibold leading-6 text-slate-700">
                  <li>운용보수, 순자산 규모, 거래량과 스프레드</li>
                  <li>추적 지수, 상위 보유 종목, 섹터와 국가 비중</li>
                  <li>배당수익률, 변동성, 최대 낙폭, NAV 괴리율</li>
                </ul>
              </div>
            </div>
          </section>

          <EtfAnalysisSection stock={stock} assetTypeLabel={assetTypeLabel} />

          <section className="space-y-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-normal text-muted">Market Price</p>
              <h2 className="mt-1 text-xl font-bold text-ink">가격 추이</h2>
            </div>
            {stock.historical.price && stock.historical.price.length > 0 ? (
              <div className="w-full">
                <StockChart
                  title={`${stock.companyName} 가격 추이 (최근 5년)`}
                  data={stock.historical.price}
                  valueFormat="currency"
                  currency={stock.currency}
                  stroke="#2563eb"
                  xKey="date"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-line bg-white p-6 text-center text-sm font-semibold text-slate-500 shadow-card">
                시세 가격 데이터가 제공되지 않는 상품입니다.
              </div>
            )}
          </section>
        </>
      ) : (
        <>
      <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
        <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)]">
          <div className="p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-normal text-muted">Overall Diagnosis</p>
                <h2 className="mt-1 text-2xl font-bold text-ink">종합 진단 카드</h2>
              </div>
              <RatingBadge rating={scoring.rating} />
            </div>

            <AiAnalysisSection
              ticker={stock.ticker}
              fallbackExplanation={scoring.explanation}
              hasApiKey={!!process.env.GEMINI_API_KEY}
            />

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-teal-100 bg-teal-50/80 px-4 py-3">
                <p className="text-xs font-bold text-teal-800">투자 매력도</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-teal-950">{scoring.attractivenessScore}</p>
              </div>
              <div className="rounded-md border border-red-100 bg-red-50/80 px-4 py-3">
                <p className="text-xs font-bold text-red-800">위험도</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-red-950">{scoring.riskScore}</p>
              </div>
              <div className="rounded-md border border-blue-100 bg-blue-50/80 px-4 py-3">
                <p className="text-xs font-bold text-blue-800">진단 스프레드</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-blue-950">
                  {scoreSpread > 0 ? "+" : ""}
                  {scoreSpread}
                </p>
              </div>
            </div>
          </div>
          <div className="border-t border-line bg-slate-950 p-5 text-white sm:p-6 lg:border-l lg:border-t-0">
            <p className="text-xs font-bold uppercase tracking-normal text-slate-400">Decision Guardrails</p>
            <h3 className="mt-2 text-lg font-bold">점수는 재무지표와 동종업계 비교 규칙으로 계산됩니다.</h3>
            <div className="mt-5 grid gap-3 text-sm">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-slate-300">강점 신호</span>
                <span className="font-bold tabular-nums text-teal-300">{scoring.positiveSignals.length}건</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-slate-300">위험 신호</span>
                <span className="font-bold tabular-nums text-red-300">{scoring.riskSignals.length}건</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">기준일</span>
                <span className="font-bold tabular-nums">{stock.dataDate}</span>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-slate-300">Provider</span>
                <span className="font-bold">{provider.id}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Score Matrix</p>
          <h2 className="mt-1 text-xl font-bold text-ink">점수 카드</h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <ScoreCard
            label="투자 매력도 점수"
            score={scoring.attractivenessScore}
            mode="attractiveness"
            description="수익성, 성장성, 동종업계 보정 밸류에이션, 현금흐름, 재무 안정성을 규칙 기반으로 가중합산합니다."
          />
          <ScoreCard
            label="위험도 점수"
            score={scoring.riskScore}
            mode="risk"
            description="점수가 높을수록 위험 신호가 많습니다. 밸류에이션 부담, 현금흐름, 부채, 사업 리스크를 반영합니다."
          />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <ScoreCard label="수익성 점수" score={scoring.qualityScore} description="ROE와 영업이익률 기반" size="compact" />
        <ScoreCard label="성장성 점수" score={scoring.growthScore} description="매출 성장률과 EPS 성장률 기반" size="compact" />
        <ScoreCard
          label="밸류에이션 점수"
          score={scoring.valuationScore}
          description="Trailing PER, Forward PER 보완값, PSR, FCF Yield와 동종업계 중앙값 비교 기반"
          size="compact"
        />
        <ScoreCard label="현금흐름 점수" score={scoring.cashflowScore} description="OCF와 FCF 양수 여부 기반" size="compact" />
        <ScoreCard
          label="재무 안정성 점수"
          score={scoring.financialSafetyScore}
          description="부채비율과 이자보상배율 기반"
          size="compact"
        />
      </section>

      <ScoreBreakdownSection scoring={scoring} />

      <ValuationFrameworkSection framework={valuationFramework} />

      <PeerComparisonSection comparison={peerComparison} />

      <ScoreBacktestSection comparison={peerComparison} currentTicker={stock.ticker} />

      <InvestmentDebateCourt ticker={stock.ticker} />

      <DataQualitySection stock={stock} provider={provider} />

      <MetricTable stock={stock} dataLabel={provider.type === "mock" ? "예시 데이터" : provider.name} />

      <section className="space-y-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Signal Review</p>
          <h2 className="mt-1 text-xl font-bold text-ink">신호 분석</h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <SignalList title="긍정 신호" signals={scoring.positiveSignals} tone="positive" />
          <SignalList title="위험 신호" signals={scoring.riskSignals} tone="risk" />
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Market Price</p>
          <h2 className="mt-1 text-xl font-bold text-ink">주가 시세 추이</h2>
        </div>
        {stock.historical.price && stock.historical.price.length > 0 ? (
          <div className="w-full">
            <StockChart
              title={`${stock.companyName} 주가 추이 (최근 5년)`}
              data={stock.historical.price}
              valueFormat="currency"
              currency={stock.currency}
              stroke="#2563eb"
              xKey="date"
            />
          </div>
        ) : (
          <div className="rounded-lg border border-line bg-white p-6 text-center text-sm font-semibold text-slate-500 shadow-card">
            시세 가격 데이터가 제공되지 않는 종목입니다.
          </div>
        )}
      </section>

      <AiPriceScenarioSection
        ticker={stock.ticker}
        currentPrice={stock.price}
        currencyCode={stock.currency}
        hasApiKey={!!process.env.GEMINI_API_KEY}
      />

      <FinancialTrendSection historical={stock.historical} currency={stock.currency} />

      <RatingChangeGuardrails stock={stock} scoring={scoring} />

      <MonitoringChecklistSection stock={stock} scoring={scoring} />
        </>
      )}

      <Disclaimer />
    </main>
  );
}

// parseMarkdown and renderBoldText helpers have been moved to AiAnalysisSection client component.
