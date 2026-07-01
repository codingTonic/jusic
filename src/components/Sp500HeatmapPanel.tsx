"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compactNumber } from "@/lib/format";
import type { Sp500HeatmapResponse, Sp500HeatmapSector, Sp500HeatmapStock } from "@/types/market";

interface Rect<T> {
  item: T;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WeightedItem<T> {
  value: number;
  payload: T;
}

type LoadState =
  | {
      status: "loading";
      data: Sp500HeatmapResponse | null;
      message: string | null;
    }
  | {
      status: "loaded";
      data: Sp500HeatmapResponse;
      message: string | null;
    }
  | {
      status: "error";
      data: Sp500HeatmapResponse | null;
      message: string;
    };

const sectorShortName: Record<string, string> = {
  "Information Technology": "TECHNOLOGY",
  "Communication Services": "COMMUNICATION",
  "Consumer Discretionary": "CONSUMER CYCLICAL",
  "Consumer Staples": "CONSUMER STAPLES",
  "Health Care": "HEALTHCARE",
  Financials: "FINANCIAL",
  Industrials: "INDUSTRIALS",
  Energy: "ENERGY",
  Materials: "MATERIALS",
  "Real Estate": "REAL ESTATE",
  Utilities: "UTILITIES"
};

function formatPercent(value: number, digits = 2) {
  if (!Number.isFinite(value)) return "0.00%";
  return `${value >= 0 ? "+" : ""}${value.toFixed(digits)}%`;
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

function getChangeTone(changePercent: number) {
  if (changePercent >= 5) return { background: "#059669", border: "#34d399", text: "#ffffff" };
  if (changePercent >= 2) return { background: "#0f9f6e", border: "#5eead4", text: "#ffffff" };
  if (changePercent >= 0.5) return { background: "#15803d", border: "#86efac", text: "#ffffff" };
  if (changePercent >= 0) return { background: "#bbf7d0", border: "#4ade80", text: "#14532d" };
  if (changePercent <= -5) return { background: "#991b1b", border: "#fca5a5", text: "#ffffff" };
  if (changePercent <= -2) return { background: "#b91c1c", border: "#fecaca", text: "#ffffff" };
  if (changePercent <= -0.5) return { background: "#dc2626", border: "#fecaca", text: "#ffffff" };
  return { background: "#fecaca", border: "#fca5a5", text: "#7f1d1d" };
}

function splitItems<T>(items: WeightedItem<T>[]) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let bestIndex = 1;
  let bestDiff = Number.POSITIVE_INFINITY;
  let running = 0;

  for (let index = 0; index < items.length - 1; index += 1) {
    running += items[index].value;
    const diff = Math.abs(total / 2 - running);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIndex = index + 1;
    }
  }

  return [items.slice(0, bestIndex), items.slice(bestIndex)] as const;
}

function binaryTreemap<T>(items: WeightedItem<T>[], x: number, y: number, width: number, height: number): Rect<T>[] {
  const validItems = items.filter((item) => item.value > 0);

  if (validItems.length === 0 || width <= 0 || height <= 0) return [];
  if (validItems.length === 1) {
    return [{ item: validItems[0].payload, x, y, width, height }];
  }

  const [leftItems, rightItems] = splitItems(validItems);
  const leftValue = leftItems.reduce((sum, item) => sum + item.value, 0);
  const totalValue = leftValue + rightItems.reduce((sum, item) => sum + item.value, 0);

  if (totalValue <= 0 || leftItems.length === 0 || rightItems.length === 0) {
    return [{ item: validItems[0].payload, x, y, width, height }];
  }

  if (width >= height) {
    const leftWidth = width * (leftValue / totalValue);
    return [
      ...binaryTreemap(leftItems, x, y, leftWidth, height),
      ...binaryTreemap(rightItems, x + leftWidth, y, width - leftWidth, height)
    ];
  }

  const topHeight = height * (leftValue / totalValue);
  return [
    ...binaryTreemap(leftItems, x, y, width, topHeight),
    ...binaryTreemap(rightItems, x, y + topHeight, width, height - topHeight)
  ];
}

function useElementSize() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const updateSize = () => {
      setSize({
        width: element.clientWidth,
        height: element.clientHeight
      });
    };
    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return { ref, size };
}

function MarketTile({ stock, rect }: { stock: Sp500HeatmapStock; rect: Rect<Sp500HeatmapStock> }) {
  const tone = getChangeTone(stock.changePercent);
  const showSymbol = rect.width >= 42 && rect.height >= 24;
  const showName = rect.width >= 92 && rect.height >= 58;
  const showPercent = rect.width >= 48 && rect.height >= 34;
  const title = `${stock.symbol} ${stock.name}\n${stock.sector} · ${stock.industry}\n${formatPercent(
    stock.changePercent
  )} · ${compactNumber(stock.marketCap, "USD")}`;

  return (
    <Link
      href={`/stocks/${encodeURIComponent(stock.yahooSymbol)}`}
      title={title}
      className="absolute overflow-hidden rounded-[3px] border p-1.5 transition hover:z-20 hover:scale-[1.015] hover:shadow-lg focus:z-20 focus:outline-none focus:ring-2 focus:ring-white"
      style={{
        left: rect.x,
        top: rect.y,
        width: Math.max(0, rect.width - 2),
        height: Math.max(0, rect.height - 2),
        background: tone.background,
        borderColor: tone.border,
        color: tone.text
      }}
    >
      {showSymbol ? <p className="truncate text-[11px] font-black leading-none sm:text-xs">{stock.symbol}</p> : null}
      {showPercent ? <p className="mt-1 text-[10px] font-bold leading-none tabular-nums">{formatPercent(stock.changePercent)}</p> : null}
      {showName ? <p className="mt-1 truncate text-[10px] font-semibold opacity-80">{stock.name}</p> : null}
    </Link>
  );
}

function SectorBlock({ sector, rect }: { sector: Sp500HeatmapSector; rect: Rect<Sp500HeatmapSector> }) {
  const headerHeight = rect.width >= 100 && rect.height >= 60 ? 24 : 0;
  const stockRects = useMemo(() => {
    const stockItems = sector.stocks
      .map((stock) => ({ value: stock.marketCap, payload: stock }))
      .sort((left, right) => right.value - left.value);

    return binaryTreemap(stockItems, 0, 0, rect.width, Math.max(0, rect.height - headerHeight));
  }, [headerHeight, rect.height, rect.width, sector.stocks]);

  return (
    <div
      className="absolute overflow-hidden rounded-md border border-slate-700 bg-slate-900"
      style={{
        left: rect.x,
        top: rect.y,
        width: Math.max(0, rect.width - 4),
        height: Math.max(0, rect.height - 4)
      }}
    >
      {headerHeight > 0 ? (
        <div className="flex h-6 items-center justify-between gap-2 border-b border-slate-700 bg-slate-800 px-2">
          <p className="truncate text-[10px] font-black uppercase tracking-normal text-slate-100">
            {sectorShortName[sector.sector] ?? sector.sector}
          </p>
          <p className={`shrink-0 text-[10px] font-black tabular-nums ${sector.changePercent >= 0 ? "text-emerald-300" : "text-red-300"}`}>
            {formatPercent(sector.changePercent)}
          </p>
        </div>
      ) : null}
      <div className="absolute inset-0" style={{ top: headerHeight }}>
        {stockRects.map((stockRect) => (
          <MarketTile key={stockRect.item.symbol} stock={stockRect.item} rect={stockRect} />
        ))}
      </div>
    </div>
  );
}

function HeatmapCanvas({ data }: { data: Sp500HeatmapResponse }) {
  const { ref, size } = useElementSize();
  const sectorRects = useMemo(() => {
    if (size.width <= 0 || size.height <= 0) return [];

    return binaryTreemap(
      data.sectors.map((sector) => ({ value: sector.marketCap, payload: sector })),
      0,
      0,
      size.width,
      size.height
    );
  }, [data.sectors, size.height, size.width]);

  return (
    <div ref={ref} className="relative h-[560px] w-full overflow-hidden rounded-lg border border-slate-800 bg-slate-950 md:h-[720px]">
      {sectorRects.map((rect) => (
        <SectorBlock key={rect.item.sector} sector={rect.item} rect={rect} />
      ))}
    </div>
  );
}

export function Sp500HeatmapPanel() {
  const [state, setState] = useState<LoadState>({
    status: "loading",
    data: null,
    message: null
  });

  const loadHeatmap = useCallback(async (refresh = false) => {
    setState((current) => ({
      status: "loading",
      data: current.data,
      message: refresh ? "최신 데이터를 다시 불러오는 중입니다." : null
    }));

    try {
      const response = await fetch(`/api/market/sp500-heatmap${refresh ? "?refresh=1" : ""}`, {
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error("S&P500 히트맵 데이터를 불러오지 못했습니다.");
      }

      const data = (await response.json()) as Sp500HeatmapResponse;
      setState({
        status: "loaded",
        data,
        message: data.isFallbackUniverse ? "외부 universe를 불러오지 못해 내장 대표 종목으로 표시 중입니다." : null
      });
    } catch (error) {
      setState((current) => ({
        status: "error",
        data: current.data,
        message: error instanceof Error ? error.message : "S&P500 히트맵 데이터를 불러오지 못했습니다."
      }));
    }
  }, []);

  useEffect(() => {
    loadHeatmap();
  }, [loadHeatmap]);

  const data = state.data;
  const topSectors = data?.sectors.slice(0, 5) ?? [];

  return (
    <section className="rounded-lg border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold uppercase tracking-normal text-slate-600">
              Market Heatmap
            </span>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
              S&P500
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-bold tracking-normal text-ink">S&P500 전체 히트맵</h2>
          <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
            구성 종목 universe는 서버에서 하루 단위로 캐싱하고, 시세와 등락률은 몇 분 단위로 재사용합니다. 박스 크기는 시가총액, 색상은 당일 등락률입니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data ? (
            <>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-600">
                {data.quoteCount}/{data.universeCount}개 표시
              </span>
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-600">
                갱신 {formatDateTime(data.generatedAt)}
              </span>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => loadHeatmap(true)}
            disabled={state.status === "loading"}
            className="h-9 rounded-md bg-slate-950 px-3 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.status === "loading" ? "불러오는 중" : "새로고침"}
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
        {data && data.sectors.length > 0 ? (
          <HeatmapCanvas data={data} />
        ) : (
          <div className="flex h-[360px] items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-sm font-bold text-slate-500">
            {state.status === "loading" ? "S&P500 히트맵을 불러오는 중입니다." : "표시할 히트맵 데이터가 없습니다."}
          </div>
        )}
      </div>

      {data ? (
        <div className="mt-4 grid gap-3 md:grid-cols-5">
          {topSectors.map((sector) => (
            <div key={sector.sector} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
              <p className="truncate text-xs font-black text-ink">{sector.sector}</p>
              <p className={`mt-1 text-xs font-black tabular-nums ${sector.changePercent >= 0 ? "text-teal-700" : "text-red-700"}`}>
                {formatPercent(sector.changePercent)}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-slate-500">
                {sector.count}개 · {compactNumber(sector.marketCap, "USD")}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {data ? (
        <p className="mt-4 text-xs font-semibold leading-5 text-slate-500">
          Universe: {data.source} · universe TTL {Math.round(data.cache.universeTtlSeconds / 3600)}시간 · 시세 TTL{" "}
          {Math.round(data.cache.quoteTtlSeconds / 60)}분
          {data.excludedCount > 0 ? ` · 시총 또는 시세 누락 ${data.excludedCount}개 제외` : ""}
        </p>
      ) : null}
    </section>
  );
}
