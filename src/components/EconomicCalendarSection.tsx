"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  EconomicCalendarEvent,
  EconomicCalendarResponse,
  EconomicEventCategory,
  EconomicEventValueSnapshot,
  EconomicImpactDirection
} from "@/types/market";

type LoadState =
  | {
      status: "loading";
      data: EconomicCalendarResponse | null;
      message: string | null;
    }
  | {
      status: "loaded";
      data: EconomicCalendarResponse;
      message: string | null;
    }
  | {
      status: "error";
      data: EconomicCalendarResponse | null;
      message: string;
    };

const categoryLabel: Record<EconomicEventCategory, string> = {
  inflation: "물가",
  labor: "고용",
  growth: "성장",
  consumer: "소비",
  policy: "금리"
};

const categoryTone: Record<EconomicEventCategory, string> = {
  inflation: "border-red-200 bg-red-50 text-red-700",
  labor: "border-blue-200 bg-blue-50 text-blue-700",
  growth: "border-emerald-200 bg-emerald-50 text-emerald-700",
  consumer: "border-amber-200 bg-amber-50 text-amber-700",
  policy: "border-violet-200 bg-violet-50 text-violet-700"
};

const directionLabel: Record<EconomicImpactDirection, string> = {
  "higher-good": "높을수록 우호적",
  "lower-good": "낮을수록 우호적",
  balanced: "균형이 중요",
  "policy-dovish-good": "완화적이면 우호적"
};

function formatKstDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "날짜 정보 없음";

  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function formatGeneratedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "갱신 시간 없음";

  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function getDayDiff(value: string) {
  const release = new Date(value);
  if (Number.isNaN(release.getTime())) return "일정";

  const diffDays = Math.ceil((release.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "오늘";
  if (diffDays === 1) return "내일";
  return `D-${diffDays}`;
}

function getValueFallback(snapshot: EconomicEventValueSnapshot, type: "result" | "forecast" | "previous") {
  if (type === "result") {
    if (snapshot.status === "scheduled") return "발표 전";
    if (snapshot.status === "pending-update") return "업데이트 대기";
    return "확인 필요";
  }

  if (type === "forecast") return "예측 API 필요";

  return "이전값 없음";
}

function formatEventValue(snapshot: EconomicEventValueSnapshot, type: "result" | "forecast" | "previous") {
  return snapshot[type] ?? getValueFallback(snapshot, type);
}

function getResultTone(snapshot: EconomicEventValueSnapshot) {
  if (snapshot.result !== null) return "text-red-600";
  if (snapshot.status === "pending-update") return "text-amber-700";
  return "text-slate-500";
}

function EventValueSnapshot({ snapshot }: { snapshot: EconomicEventValueSnapshot }) {
  const hasAnyExternalValue = snapshot.result !== null || snapshot.forecast !== null || snapshot.previous !== null;

  return (
    <div className="mt-3 border-y border-slate-100 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words text-[11px] font-black text-slate-500">발표값</p>
          <p className="mt-0.5 break-words text-xs font-bold text-slate-700">{snapshot.metricLabel}</p>
        </div>
        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-500">
          단위 {snapshot.unitLabel}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 overflow-hidden rounded-md border border-slate-200 bg-slate-50">
        <div className="min-w-0 border-r border-slate-200 px-2 py-2 text-center">
          <p className="text-[10px] font-black text-slate-500">결과</p>
          <p className={`mt-1 break-words text-sm font-black tabular-nums ${getResultTone(snapshot)}`}>
            {formatEventValue(snapshot, "result")}
          </p>
        </div>
        <div className="min-w-0 border-r border-slate-200 px-2 py-2 text-center">
          <p className="text-[10px] font-black text-slate-500">예측</p>
          <p className="mt-1 break-words text-sm font-black tabular-nums text-slate-700">{formatEventValue(snapshot, "forecast")}</p>
        </div>
        <div className="min-w-0 px-2 py-2 text-center">
          <p className="text-[10px] font-black text-slate-500">이전</p>
          <p className="mt-1 break-words text-sm font-black tabular-nums text-slate-700">{formatEventValue(snapshot, "previous")}</p>
        </div>
      </div>

      {hasAnyExternalValue ? (
        <p className="mt-2 text-[11px] font-semibold leading-5 text-slate-500">
          값 출처: {snapshot.source}
          {snapshot.updatedAt ? ` · 기준 ${snapshot.updatedAt}` : ""}
        </p>
      ) : (
        <p className="mt-2 text-[11px] font-semibold leading-5 text-slate-500">
          예측값은 Trading Economics API 키 연동 후 표시됩니다.
        </p>
      )}
    </div>
  );
}

function EconomicEventCard({ event }: { event: EconomicCalendarEvent }) {
  const categoryClass = categoryTone[event.category];

  return (
    <article className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className={`rounded-md border px-2 py-0.5 text-[11px] font-black ${categoryClass}`}>
            {categoryLabel[event.category]}
          </span>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-black text-slate-600">
            {event.importance === "high" ? "중요" : "참고"}
          </span>
        </div>
        <span className="rounded-md bg-slate-950 px-2 py-1 text-[11px] font-black text-white">{getDayDiff(event.releaseAt)}</span>
      </div>

      <div className="mt-3 min-w-0">
        <p className="break-words text-sm font-black text-blue-700">{formatKstDate(event.releaseAt)}</p>
        <p className="mt-1 text-[11px] font-bold text-slate-500">
          미국 {event.releaseTimeEt} · {event.referencePeriod}
        </p>
        <h3 className="mt-3 break-words text-xl font-black tracking-normal text-ink">{event.shortName}</h3>
        <p className="mt-1 break-words text-sm font-bold text-slate-600">{event.name}</p>
      </div>

      <p className="mt-3 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold leading-5 text-slate-700">
        {event.oneLineMeaning}
      </p>

      <EventValueSnapshot snapshot={event.valueSnapshot} />

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="min-w-0 rounded-md border border-red-100 bg-red-50/70 px-3 py-2">
          <p className="text-[11px] font-black text-red-700">예상보다 높으면</p>
          <p className="mt-1 break-words text-xs font-semibold leading-5 text-slate-700">{event.ifHigher}</p>
        </div>
        <div className="min-w-0 rounded-md border border-emerald-100 bg-emerald-50/70 px-3 py-2">
          <p className="text-[11px] font-black text-emerald-700">예상보다 낮으면</p>
          <p className="mt-1 break-words text-xs font-semibold leading-5 text-slate-700">{event.ifLower}</p>
        </div>
      </div>

      <div className="mt-3 rounded-md border border-blue-100 bg-blue-50/70 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-blue-200 bg-white px-1.5 py-0.5 text-[10px] font-black text-blue-700">
            {directionLabel[event.impactDirection]}
          </span>
          <span className="text-[11px] font-black text-blue-800">초보자 기준</span>
        </div>
        <p className="mt-1.5 break-words text-xs font-semibold leading-5 text-slate-700">{event.beginnerRule}</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {event.marketFocus.map((focus) => (
          <span key={focus} className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
            {focus}
          </span>
        ))}
      </div>
    </article>
  );
}

export function EconomicCalendarSection() {
  const [state, setState] = useState<LoadState>({
    status: "loading",
    data: null,
    message: null
  });

  const loadCalendar = useCallback(async (refresh = false) => {
    setState((current) => ({
      status: "loading",
      data: current.data,
      message: null
    }));

    try {
      const response = await fetch(`/api/market/economic-calendar?limit=8${refresh ? "&refresh=1" : ""}`, {
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error("경제 발표 일정을 불러오지 못했습니다.");
      }

      const data = (await response.json()) as EconomicCalendarResponse;
      setState({
        status: "loaded",
        data,
        message: null
      });
    } catch (error) {
      setState((current) => ({
        status: "error",
        data: current.data,
        message: error instanceof Error ? error.message : "경제 발표 일정을 불러오지 못했습니다."
      }));
    }
  }, []);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const data = state.data;

  return (
    <section className="rounded-lg border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold uppercase tracking-normal text-slate-600">
              Macro Guide
            </span>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
              공식 일정 기반
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-bold tracking-normal text-ink">미국 경제 발표 캘린더</h2>
          <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
            CPI, 고용보고서, PCE, FOMC처럼 시장을 크게 움직일 수 있는 발표를 날짜순으로 정리합니다. 숫자는 컨센서스와 경기 국면에 따라 해석이 달라질 수 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data ? (
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-600">
              갱신 {formatGeneratedAt(data.generatedAt)}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => loadCalendar(true)}
            disabled={state.status === "loading"}
            className="h-9 rounded-md bg-slate-950 px-3 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.status === "loading" ? "불러오는 중" : "새로고침"}
          </button>
        </div>
      </div>

      {state.message ? (
        <p className="mt-4 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm font-bold text-red-800">{state.message}</p>
      ) : null}

      <div className="mt-5">
        {data && data.events.length > 0 ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {data.events.map((event) => (
              <EconomicEventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="flex min-h-[180px] items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 text-center text-sm font-bold text-slate-500">
            {state.status === "loading" ? "미국 경제 발표 일정을 불러오는 중입니다." : "표시할 경제 발표 일정이 없습니다."}
          </div>
        )}
      </div>

      {data ? (
        <p className="mt-4 text-xs font-semibold leading-5 text-slate-500">
          Source: {data.source} · 발표 시간은 미국 동부시간 기준이며 화면에는 한국시간으로 변환해 표시합니다.
        </p>
      ) : null}
    </section>
  );
}
