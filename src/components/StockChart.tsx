"use client";

import { type FocusEvent, type PointerEvent, useId, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { compactNumber, ratio } from "@/lib/format";
import type { CurrencyCode } from "@/types/stock";

type ChartXAxisKey = "year" | "period" | "date";

type ChartDataPoint = {
  value: number | null;
  year?: number;
  period?: string;
  date?: string;
};

type BeginnerGuide = {
  watchPoint: string;
  goodFlow: string;
  cautionFlow: string;
  commonMisread: string;
};

interface StockChartProps {
  title: string;
  data: ChartDataPoint[];
  valueFormat: "currency" | "ratio";
  currency?: CurrencyCode;
  stroke?: string;
  xKey?: ChartXAxisKey;
  help?: {
    label: string;
    description: string;
    hint: string;
  };
  beginnerGuide?: BeginnerGuide;
}

const isDateLikeLabel = (value: string) => /^\d{4}-\d{2}-\d{2}/.test(value);

export function StockChart({
  title,
  data,
  valueFormat,
  currency,
  stroke = "#2563eb",
  xKey = "year",
  help,
  beginnerGuide
}: StockChartProps) {
  const gradientId = useId().replace(/:/g, "");
  const helpId = `${gradientId}-help`;
  const guideId = `${gradientId}-guide`;
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const formatValue = (value: number | null) =>
    valueFormat === "currency" ? compactNumber(value, currency) : ratio(value);
  const validValues = data.filter((item) => typeof item.value === "number" && Number.isFinite(item.value));
  const latest = validValues.at(-1);

  const formatXAxis = (tickItem: unknown) => {
    if (typeof tickItem === "string" && isDateLikeLabel(tickItem)) {
      const date = new Date(tickItem);
      return `${date.getFullYear().toString().slice(-2)}/${(date.getMonth() + 1).toString().padStart(2, "0")}`;
    }
    return typeof tickItem === "number" || typeof tickItem === "string" ? String(tickItem) : "";
  };

  const firstLabel = data[0]?.[xKey];
  const lastLabel = data.at(-1)?.[xKey];

  const formatLabelRange = (val: string | number | null | undefined) => {
    if (typeof val === "string" && isDateLikeLabel(val)) {
      const date = new Date(val);
      return `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
    }
    if (typeof val === "number") {
      return `${val}년`;
    }
    return val ? String(val) : "";
  };

  const isFinePointer = () =>
    typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const handleHelpPointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") {
      setIsHelpOpen(true);
    }
  };

  const handleHelpPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") {
      setIsHelpOpen(false);
    }
  };

  const handleHelpBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;

    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
      setIsHelpOpen(false);
    }
  };

  const guideItems = beginnerGuide
    ? [
        { title: "이 차트에서 봐야 할 점", body: beginnerGuide.watchPoint },
        { title: "좋은 흐름", body: beginnerGuide.goodFlow },
        { title: "주의할 흐름", body: beginnerGuide.cautionFlow },
        { title: "초보자가 흔히 오해하는 점", body: beginnerGuide.commonMisread }
      ]
    : [];

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div
          className="relative min-w-0"
          onPointerEnter={handleHelpPointerEnter}
          onPointerLeave={handleHelpPointerLeave}
          onBlur={handleHelpBlur}
        >
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Trend Chart</p>
          <div className="mt-1 flex min-w-0 items-start gap-2">
            <h2 className="min-w-0 text-base font-bold leading-6 text-ink">{title}</h2>
            {help ? (
              <button
                type="button"
                aria-label={`${help.label} 설명 보기`}
                aria-expanded={isHelpOpen}
                aria-controls={helpId}
                onClick={() => {
                  if (isFinePointer()) {
                    setIsHelpOpen(true);
                    return;
                  }

                  setIsHelpOpen((current) => !current);
                }}
                onFocus={() => {
                  if (isFinePointer()) {
                    setIsHelpOpen(true);
                  }
                }}
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-black text-slate-600 shadow-sm transition hover:border-slate-400 hover:text-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                ?
              </button>
            ) : null}
          </div>
          {help && isHelpOpen ? (
            <div
              id={helpId}
              role="tooltip"
              className="z-20 mt-3 max-w-md rounded-md border border-slate-200 bg-white p-3 text-sm shadow-card sm:absolute sm:left-0 sm:top-full sm:mt-2 sm:w-80"
            >
              <p className="font-bold text-ink">{help.label}</p>
              <p className="mt-1 leading-5 text-slate-600">{help.description}</p>
              <p className="mt-2 text-xs font-semibold leading-5 text-slate-500">{help.hint}</p>
            </div>
          ) : null}
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-semibold text-muted">
            {formatLabelRange(firstLabel)} - {formatLabelRange(lastLabel)}
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-ink">{latest ? formatValue(latest.value) : "데이터 없음"}</p>
        </div>
      </div>
      <div className="h-72 px-2 pb-4 pt-5 sm:h-80 sm:px-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 18, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={stroke} stopOpacity={0.22} />
                <stop offset="95%" stopColor={stroke} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey={xKey}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#64748b", fontSize: 12 }}
              tickFormatter={formatXAxis}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#64748b", fontSize: 12 }}
              width={72}
              tickFormatter={(value) => formatValue(Number(value))}
            />
            <Tooltip
              formatter={(value) => [formatValue(Number(value)), title]}
              labelFormatter={(label) => formatLabelRange(label)}
              contentStyle={{
                border: "1px solid #dce3ec",
                borderRadius: 8,
                boxShadow: "0 12px 32px rgba(15, 23, 42, 0.1)"
              }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={stroke}
              strokeWidth={3}
              fill={`url(#${gradientId})`}
              fillOpacity={1}
              dot={{ r: 3, strokeWidth: 2, fill: "#fff" }}
              activeDot={{ r: 5 }}
              connectNulls={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {beginnerGuide ? (
        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4">
          <button
            type="button"
            aria-expanded={isGuideOpen}
            aria-controls={guideId}
            onClick={() => setIsGuideOpen((current) => !current)}
            className="inline-flex min-h-10 w-full items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-sm font-bold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:w-auto"
          >
            <span>초보자 해설 {isGuideOpen ? "닫기" : "보기"}</span>
            <span className="text-base leading-none text-slate-500">{isGuideOpen ? "-" : "+"}</span>
          </button>

          {isGuideOpen ? (
            <div id={guideId} className="mt-4 grid gap-3 sm:grid-cols-2">
              {guideItems.map((item) => (
                <div key={item.title} className="rounded-md border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-bold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
