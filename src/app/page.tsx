import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { RatingBadge } from "@/components/RatingBadge";
import { StockSearch } from "@/components/StockSearch";
import { compactNumber, currency } from "@/lib/format";
import { getExploreStocks, getStockSummaries } from "@/lib/stockService";
import { QuickExploreSection } from "@/components/QuickExploreSection";
import { TrendingStocksSection } from "@/components/TrendingStocksSection";
import { EconomicCalendarSection } from "@/components/EconomicCalendarSection";
import { Sp500HeatmapPanel } from "@/components/Sp500HeatmapPanel";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export default async function Home() {
  const cookieStore = cookies();
  const watchlistCookie = cookieStore.get("watchlist");
  let watchlistTickers: string[] = [];
  if (watchlistCookie) {
    try {
      const parsedWatchlist = JSON.parse(decodeURIComponent(watchlistCookie.value));
      watchlistTickers = Array.isArray(parsedWatchlist) ? parsedWatchlist : [];
    } catch {
      // ignore
    }
  }

  const [summariesRes, usLargeCapStocks, krLargeCapStocks, techAiStocks] = await Promise.all([
    getStockSummaries(watchlistTickers),
    getExploreStocks("us-large-cap"),
    getExploreStocks("kr-large-cap"),
    getExploreStocks("tech-ai")
  ]);
  const { stocks, provider } = summariesRes;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-7 px-4 py-6 sm:px-6 lg:px-8">
      <section className="rounded-lg border border-line bg-white/95 p-5 shadow-card sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold uppercase tracking-normal text-slate-600">
                Financial Health
              </span>
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                {provider.name}
              </span>
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-normal text-ink sm:text-4xl">종목 건강진단</h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
              재무제표와 밸류에이션 지표를 기준으로 매력도, 위험도, 현금흐름 신호를 한 화면에서 정리합니다.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/portfolio"
                className="inline-flex h-10 items-center rounded-md bg-slate-950 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800"
              >
                내 포트폴리오 관리
              </Link>
            </div>
          </div>
          <StockSearch />
        </div>
      </section>

      <QuickExploreSection
        usLargeCapStocks={usLargeCapStocks}
        krLargeCapStocks={krLargeCapStocks}
        techAiStocks={techAiStocks}
        providerType={provider.type}
      />

      <TrendingStocksSection />

      <EconomicCalendarSection />

      <Sp500HeatmapPanel />

      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Watchlist</p>
            <h2 className="mt-1 text-xl font-bold text-ink">건강진단 대상 종목</h2>
          </div>
          <p className="text-sm font-semibold text-slate-500">{stocks.length}개 종목</p>
        </div>
        {stocks.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {stocks.map((stock) => (
              <Link
                key={stock.ticker}
                href={`/stocks/${stock.ticker}`}
                className="group rounded-lg border border-line bg-white p-5 shadow-card transition hover:border-blue-300 hover:shadow-soft"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-normal text-muted">{stock.exchange}</p>
                    <h3 className="mt-1 text-2xl font-bold tracking-normal text-ink">{stock.ticker}</h3>
                  </div>
                  <RatingBadge rating={stock.rating} />
                </div>
                <p className="mt-3 min-h-10 text-sm font-semibold leading-5 text-slate-700">{stock.companyName}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-muted">현재가</p>
                    <p className="mt-1 truncate font-bold text-ink">{currency(stock.price, stock.currency)}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-muted">시가총액</p>
                    <p className="mt-1 truncate font-bold text-ink">{compactNumber(stock.marketCap, stock.currency)}</p>
                  </div>
                </div>
                <p className="mt-4 text-xs font-semibold text-muted">
                  {stock.providerName} · {stock.dataDate}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center shadow-card">
            <p className="text-sm font-bold text-slate-700">건강진단 대상 종목이 비어 있습니다.</p>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
              상단의 검색창이나 빠른 종목 탐색을 활용해 종목을 살펴보고, 관심 있는 종목을 진단 대상에 추가해 보세요.
            </p>
          </div>
        )}
      </section>

      <Disclaimer />
    </main>
  );
}
