"use client";

import { useState } from "react";
import Link from "next/link";
import { currency } from "@/lib/format";
import type { ExploreStock } from "@/types/stock";

interface QuickExploreSectionProps {
  usLargeCapStocks: ExploreStock[];
  krLargeCapStocks: ExploreStock[];
  techAiStocks: ExploreStock[];
  providerType: string;
}

type ExploreSection = {
  id: string;
  title: string;
  subtitle: string;
  stocks: ExploreStock[];
  dotClass: string;
};

function ExploreCard({ section }: { section: ExploreSection }) {
  return (
    <div className="space-y-4 rounded-lg border border-line bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${section.dotClass}`} />
          <h3 className="text-sm font-bold text-slate-900">{section.title}</h3>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-normal text-slate-400">
          {section.subtitle}
        </span>
      </div>

      <div className="space-y-2">
        {section.stocks.map((stock) => {
          const isPositive = stock.changePercent >= 0;
          return (
            <Link
              key={stock.ticker}
              href={`/stocks/${encodeURIComponent(stock.ticker)}`}
              className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-slate-100 bg-slate-50/70 px-3 py-2.5 transition hover:border-blue-200 hover:bg-white"
            >
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-bold text-slate-900 transition-colors group-hover:border-blue-200 group-hover:text-blue-700">
                    {stock.ticker}
                  </span>
                  <span className="truncate text-xs font-semibold text-slate-500 transition-colors group-hover:text-slate-800">
                    {stock.companyName}
                  </span>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs font-bold text-slate-950 tabular-nums">
                  {currency(stock.price, stock.currency)}
                </p>
                <p className={`mt-0.5 text-[10px] font-bold tabular-nums ${isPositive ? "text-teal-600" : "text-rose-600"}`}>
                  {isPositive ? "▲" : "▼"} {Math.abs(stock.changePercent).toFixed(2)}%
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function QuickExploreSection({
  usLargeCapStocks,
  krLargeCapStocks,
  techAiStocks,
  providerType
}: QuickExploreSectionProps) {
  const sections: ExploreSection[] = [
    {
      id: "us-large-cap",
      title: "미국 대표주",
      subtitle: "시세 기준 정렬",
      stocks: usLargeCapStocks,
      dotClass: "bg-blue-500"
    },
    {
      id: "kr-large-cap",
      title: "국내 대표주",
      subtitle: "시세 기준 정렬",
      stocks: krLargeCapStocks,
      dotClass: "bg-emerald-500"
    },
    {
      id: "tech-ai",
      title: "기술·AI",
      subtitle: "시세 기준 정렬",
      stocks: techAiStocks,
      dotClass: "bg-violet-500"
    }
  ];
  const [activeSectionId, setActiveSectionId] = useState(sections[0].id);
  const activeSection = sections.find((section) => section.id === activeSectionId) ?? sections[0];

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Daily Explore</p>
          <h2 className="mt-1 text-xl font-bold text-ink">빠른 종목 탐색</h2>
        </div>
        <span className="w-fit rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-500">
          {providerType === "mock" ? "예시 데이터" : "매일 갱신"}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-card md:hidden">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            aria-pressed={activeSectionId === section.id}
            onClick={() => setActiveSectionId(section.id)}
            className={`h-10 min-w-0 rounded-md px-1 text-xs font-bold transition ${
              activeSectionId === section.id
                ? "bg-slate-950 text-white"
                : "text-slate-600 hover:bg-slate-50 hover:text-ink"
            }`}
          >
            <span className="block truncate">{section.title}</span>
          </button>
        ))}
      </div>

      <div className="md:hidden">
        <ExploreCard section={activeSection} />
      </div>

      <div className="hidden gap-4 md:grid md:grid-cols-3">
        {sections.map((section) => (
          <ExploreCard key={section.id} section={section} />
        ))}
      </div>
    </section>
  );
}
