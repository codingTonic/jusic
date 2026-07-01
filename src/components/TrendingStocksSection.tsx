"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { compactNumber, currency } from "@/lib/format";
import type { TrendingStock, TrendingStocksResponse } from "@/types/market";

type LoadState =
  | {
      status: "loading";
      data: TrendingStocksResponse | null;
      message: string | null;
    }
  | {
      status: "loaded";
      data: TrendingStocksResponse;
      message: string | null;
    }
  | {
      status: "error";
      data: TrendingStocksResponse | null;
      message: string;
    };

function formatPercent(value: number) {
  if (!Number.isFinite(value)) return "0.00%";
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "시간 정보 없음";

  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function formatVolumeRatio(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "거래량 비교 없음";
  return `평균 대비 ${value.toFixed(1)}배`;
}

function getToneClass(stock: TrendingStock) {
  if (stock.direction === "up") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (stock.direction === "down") return "border-red-200 bg-red-50 text-red-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function getBarClass(stock: TrendingStock) {
  if (stock.direction === "up") return "bg-emerald-500";
  if (stock.direction === "down") return "bg-red-500";
  return "bg-slate-400";
}

function buildReasonPoints(stock: TrendingStock) {
  const points: string[] = [];

  if (stock.volumeRatio !== null && Number.isFinite(stock.volumeRatio) && stock.volumeRatio >= 1.5) {
    points.push(`거래량이 평소보다 ${stock.volumeRatio.toFixed(1)}배 많습니다.`);
  } else if (stock.volume !== null && Number.isFinite(stock.volume)) {
    points.push(`오늘 거래량 ${compactNumber(stock.volume)} 기준으로 관찰 중입니다.`);
  } else {
    points.push("거래량 비교 데이터가 부족해 가격 변동과 테마를 우선 반영했습니다.");
  }

  if (Math.abs(stock.changePercent) >= 4) {
    points.push(`가격이 ${formatPercent(stock.changePercent)} 움직여 단기 관심도가 올라갔습니다.`);
  } else if (Math.abs(stock.changePercent) >= 1) {
    points.push(`당일 변동률 ${formatPercent(stock.changePercent)}로 관찰 구간입니다.`);
  } else {
    points.push("가격 변동은 크지 않지만 관련 테마 후보군에 포함됐습니다.");
  }

  if (stock.tags.length > 0) {
    points.push(`${stock.tags.slice(0, 2).join("·")} 테마와 연결된 종목입니다.`);
  }

  return points.slice(0, 3);
}

function TrendingStockCard({ stock, rank }: { stock: TrendingStock; rank: number }) {
  const toneClass = getToneClass(stock);
  const barClass = getBarClass(stock);
  const reasonPoints = buildReasonPoints(stock);

  return (
    <Link
      href={`/stocks/${encodeURIComponent(stock.ticker)}`}
      className="group flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-card transition hover:border-blue-300 hover:shadow-soft"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-black text-slate-600">
              #{rank}
            </span>
            <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-black text-blue-800">
              {stock.region === "KR" ? "국내" : "미국"}
            </span>
          </div>
          <h3 className="mt-2 break-words text-lg font-black tracking-normal text-ink">{stock.displayTicker}</h3>
          <p className="mt-1 line-clamp-2 min-h-10 break-words text-xs font-semibold leading-5 text-slate-500">
            {stock.companyName}
          </p>
        </div>
        <div className={`shrink-0 rounded-md border px-2 py-1 text-right text-xs font-black tabular-nums ${toneClass}`}>
          {formatPercent(stock.changePercent)}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-muted">현재가</p>
          <p className="mt-1 break-words text-sm font-black tabular-nums text-ink">{currency(stock.price, stock.currency)}</p>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-muted">관심 점수</p>
          <p className="mt-1 text-sm font-black tabular-nums text-ink">{stock.attentionScore}</p>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
          <span>{formatVolumeRatio(stock.volumeRatio)}</span>
          <span>{compactNumber(stock.volume)}</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className={`h-full rounded-full ${barClass}`} style={{ width: `${Math.min(100, Math.max(8, stock.attentionScore))}%` }} />
        </div>
      </div>

      <div className="mt-3 rounded-md border border-blue-100 bg-blue-50/70 px-3 py-2">
        <p className="text-[11px] font-black text-blue-800">주목 이유</p>
        <ul className="mt-1.5 grid gap-1">
          {reasonPoints.map((point) => (
            <li key={point} className="break-words text-[11px] font-semibold leading-5 text-slate-700">
              {point}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-2 rounded-md border border-amber-100 bg-amber-50/70 px-3 py-2">
        <p className="text-[11px] font-black text-amber-800">주의할 점</p>
        <p className="mt-1 break-words text-[11px] font-semibold leading-5 text-slate-700">{stock.riskNote}</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {stock.tags.slice(0, 2).map((tag) => (
          <span key={tag} className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
            {tag}
          </span>
        ))}
      </div>
    </Link>
  );
}

export function TrendingStocksSection() {
  const [state, setState] = useState<LoadState>({
    status: "loading",
    data: null,
    message: null
  });

  const loadTrending = useCallback(async (refresh = false) => {
    setState((current) => ({
      status: "loading",
      data: current.data,
      message: refresh ? "오늘 후보를 다시 계산하는 중입니다." : null
    }));

    try {
      const response = await fetch(`/api/market/trending-stocks?limit=10${refresh ? "&refresh=1" : ""}`, {
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error("오늘 주목 종목을 불러오지 못했습니다.");
      }

      const data = (await response.json()) as TrendingStocksResponse;
      setState({
        status: "loaded",
        data,
        message: data.isFallback ? "외부 시세 조회가 불안정해 내장 일별 후보군으로 표시 중입니다." : null
      });
    } catch (error) {
      setState((current) => ({
        status: "error",
        data: current.data,
        message: error instanceof Error ? error.message : "오늘 주목 종목을 불러오지 못했습니다."
      }));
    }
  }, []);

  useEffect(() => {
    loadTrending();
  }, [loadTrending]);

  const data = state.data;

  return (
    <section className="rounded-lg border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold uppercase tracking-normal text-slate-600">
              Trending Watch
            </span>
            <span className="rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-800">
              매일 갱신
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-bold tracking-normal text-ink">오늘 주목 종목</h2>
          <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
            거래량, 등락률, 테마 가중치를 합산해 오늘 먼저 들여다볼 후보를 정렬합니다. 매수 추천이 아니라 진단을 시작할 관찰 목록입니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data ? (
            <>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-600">
                {data.quoteCount}/{data.universeCount}개 확인
              </span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-600">
                갱신 {formatDateTime(data.generatedAt)}
              </span>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => loadTrending(true)}
            disabled={state.status === "loading"}
            className="h-9 rounded-md bg-slate-950 px-3 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.status === "loading" ? "계산 중" : "새로고침"}
          </button>
        </div>
      </div>

      {state.message ? (
        <p
          className={`mt-4 rounded-md border px-3 py-2 text-sm font-bold ${
            state.status === "error"
              ? "border-red-100 bg-red-50 text-red-800"
              : "border-amber-100 bg-amber-50 text-amber-800"
          }`}
        >
          {state.message}
        </p>
      ) : null}

      <div className="mt-5">
        {data && data.stocks.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {data.stocks.map((stock, index) => (
              <TrendingStockCard key={stock.ticker} stock={stock} rank={index + 1} />
            ))}
          </div>
        ) : (
          <div className="flex min-h-[180px] items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 text-center text-sm font-bold text-slate-500">
            {state.status === "loading" ? "오늘 주목 종목을 계산하는 중입니다." : "표시할 주목 종목이 없습니다."}
          </div>
        )}
      </div>

      {data ? (
        <p className="mt-4 text-xs font-semibold leading-5 text-slate-500">
          Source: {data.source} · 기준일 {data.dateKey} · cache TTL {Math.round(data.cache.ttlSeconds / 3600)}시간
          {data.failedSymbols.length > 0 ? ` · 조회 실패 ${data.failedSymbols.length}개` : ""}
        </p>
      ) : null}
    </section>
  );
}
