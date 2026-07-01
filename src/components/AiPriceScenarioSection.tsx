"use client";

import { useState } from "react";
import { currency } from "@/lib/format";
import type { CurrencyCode } from "@/types/stock";

interface AiPriceScenarioBand {
  label: string;
  rangeLow: number;
  rangeHigh: number;
  assumptions: string[];
  interpretation: string;
}

type DirectionSide = "상방" | "중립" | "하방";
type DirectionConfidence = "낮음" | "보통" | "높음";

interface AiDirectionalView {
  leadingSide: DirectionSide;
  upsideProbability: number;
  neutralProbability: number;
  downsideProbability: number;
  confidence: DirectionConfidence;
  reasoning: string;
}

interface AiDirectionFactor {
  label: string;
  side: DirectionSide;
  impact: number;
  detail: string;
}

interface AiPriceScenarioData {
  timeHorizon: string;
  summary: string;
  directionalView: AiDirectionalView;
  directionFactors?: AiDirectionFactor[];
  scenarios: AiPriceScenarioBand[];
  keyDrivers: string[];
  downsideRisks: string[];
  watchPoints: string[];
  disclaimer: string;
  source?: "gemini" | "ruleFallback";
}

interface AiPriceScenarioSectionProps {
  ticker: string;
  currentPrice: number;
  currencyCode: CurrencyCode;
  hasApiKey: boolean;
}

const scenarioTone: Record<string, { border: string; badge: string; bar: string }> = {
  보수적: {
    border: "border-red-100 bg-red-50/50",
    badge: "border-red-200 bg-white text-red-800",
    bar: "bg-red-500"
  },
  기준: {
    border: "border-blue-100 bg-blue-50/50",
    badge: "border-blue-200 bg-white text-blue-800",
    bar: "bg-blue-600"
  },
  낙관: {
    border: "border-teal-100 bg-teal-50/50",
    badge: "border-teal-200 bg-white text-teal-800",
    bar: "bg-teal-500"
  }
};

const directionTone: Record<DirectionSide, { border: string; bg: string; text: string; bar: string }> = {
  상방: {
    border: "border-teal-200",
    bg: "bg-teal-50",
    text: "text-teal-900",
    bar: "bg-teal-500"
  },
  중립: {
    border: "border-blue-200",
    bg: "bg-blue-50",
    text: "text-blue-900",
    bar: "bg-blue-600"
  },
  하방: {
    border: "border-red-200",
    bg: "bg-red-50",
    text: "text-red-900",
    bar: "bg-red-500"
  }
};

const formatChangePercent = (price: number, currentPrice: number) => {
  if (!Number.isFinite(price) || !Number.isFinite(currentPrice) || currentPrice <= 0) {
    return "계산 불가";
  }

  const change = ((price - currentPrice) / currentPrice) * 100;
  return `${change > 0 ? "+" : ""}${change.toFixed(1)}%`;
};

const scenarioWidth = (low: number, high: number, currentPrice: number) => {
  const maxValue = Math.max(low, high, currentPrice) * 1.1;

  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return 0;
  }

  return Math.max(8, Math.min(100, (high / maxValue) * 100));
};

export function AiPriceScenarioSection({
  ticker,
  currentPrice,
  currencyCode,
  hasApiKey
}: AiPriceScenarioSectionProps) {
  const [loading, setLoading] = useState(false);
  const [scenario, setScenario] = useState<AiPriceScenarioData | null>(null);
  const [error, setError] = useState(false);

  async function loadScenario() {
    if (!hasApiKey || loading || scenario) {
      return;
    }

    setLoading(true);
    setError(false);

    try {
      const res = await fetch(`/api/stocks/${encodeURIComponent(ticker)}/price-scenario`);
      if (!res.ok) {
        throw new Error("Failed to fetch AI price scenario");
      }

      const data = await res.json();
      if (!data.aiPriceScenario) {
        setError(true);
        return;
      }

      const parsed =
        typeof data.aiPriceScenario === "string" ? JSON.parse(data.aiPriceScenario) : data.aiPriceScenario;
      setScenario(parsed);
    } catch (err) {
      console.error("Error loading AI price scenario:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  const renderLoadButton = (label = "AI 방향성 판단 보기") => (
    <button
      type="button"
      onClick={loadScenario}
      disabled={loading}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-slate-900 bg-slate-950 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-700 focus:ring-offset-2 disabled:cursor-wait disabled:bg-slate-400 sm:w-auto"
    >
      {label}
    </button>
  );

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">AI Directional View</p>
            <h2 className="mt-1 text-xl font-bold text-ink">AI 방향성 판단</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              Gemini가 현재 재무지표, 가격 부담, 추이, 동종업계 비교를 바탕으로 상방·중립·하방 가능성을 정리합니다.
            </p>
          </div>
          <div className="shrink-0 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold tabular-nums text-ink">
            현재가 {currency(currentPrice, currencyCode)}
          </div>
        </div>
      </div>

      <div className="p-5">
        {!hasApiKey ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4">
            <h3 className="text-sm font-bold text-amber-900">Gemini API key가 필요합니다</h3>
            <p className="mt-2 text-sm font-semibold leading-6 text-amber-800">
              <code>.env.local</code> 또는 Vercel 환경변수에 <code>GEMINI_API_KEY</code>를 등록하면 이 섹션에서 방향성 판단을 생성할 수 있습니다.
            </p>
          </div>
        ) : null}

        {hasApiKey && !loading && !scenario && !error ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">클릭할 때만 Gemini를 호출합니다</h3>
                <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">
                  방향성 판단을 보고 싶을 때만 토큰을 사용합니다. 결과는 예측 확정이 아니라 가정 기반 가능성입니다.
                </p>
              </div>
              {renderLoadButton()}
            </div>
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-5">
            <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
              Gemini가 방향성 판단을 생성 중입니다...
            </div>
            <div className="mt-5 grid animate-pulse gap-4 md:grid-cols-3">
              <div className="h-40 rounded-lg bg-slate-200/60" />
              <div className="h-40 rounded-lg bg-slate-200/60" />
              <div className="h-40 rounded-lg bg-slate-200/60" />
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50/70 p-4">
            <h3 className="text-sm font-bold text-red-900">AI 방향성 판단 로드 실패</h3>
            <p className="mt-2 text-sm font-semibold leading-6 text-red-800">
              Gemini 응답을 방향성 판단 형식으로 정리하지 못했거나 API 호출 중 일시적인 오류가 발생했습니다.
            </p>
            <div className="mt-3">{renderLoadButton("다시 생성하기")}</div>
          </div>
        ) : null}

        {scenario ? (
          <div className="space-y-5">
            <DirectionalViewCard scenario={scenario} />
            <DirectionFactorList factors={scenario.directionFactors ?? []} />

            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700">
                  {scenario.timeHorizon}
                </span>
                <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                  {scenario.source === "ruleFallback" ? "규칙 기반 보완" : "Gemini 생성"}
                </span>
              </div>
              <p className="mt-3 text-sm font-semibold leading-6 text-slate-700">{scenario.summary}</p>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-normal text-muted">Reference Ranges</p>
              <h3 className="mt-1 text-base font-bold text-ink">참고용 가격 범위</h3>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {scenario.scenarios.map((item) => {
                const tone = scenarioTone[item.label] ?? scenarioTone["기준"];
                const lowChange = formatChangePercent(item.rangeLow, currentPrice);
                const highChange = formatChangePercent(item.rangeHigh, currentPrice);

                return (
                  <article key={item.label} className={`rounded-lg border p-4 ${tone.border}`}>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-black text-ink">{item.label} 시나리오</h3>
                      <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${tone.badge}`}>
                        {item.label}
                      </span>
                    </div>
                    <p className="mt-4 text-2xl font-black tabular-nums text-ink">
                      {currency(item.rangeLow, currencyCode)} - {currency(item.rangeHigh, currencyCode)}
                    </p>
                    <p className="mt-2 text-xs font-bold text-slate-600">
                      현재가 대비 {lowChange} ~ {highChange}
                    </p>
                    <div className="mt-3 h-2 rounded-full bg-white/80">
                      <div
                        className={`h-2 rounded-full ${tone.bar}`}
                        style={{ width: `${scenarioWidth(item.rangeLow, item.rangeHigh, currentPrice)}%` }}
                      />
                    </div>
                    <p className="mt-4 text-sm font-semibold leading-6 text-slate-700">{item.interpretation}</p>
                    <ul className="mt-4 space-y-2">
                      {item.assumptions.map((assumption) => (
                        <li key={assumption} className="ml-4 list-disc text-xs font-semibold leading-5 text-slate-600">
                          {assumption}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <InfoList title="상방 동인" items={scenario.keyDrivers} tone="positive" />
              <InfoList title="하방 위험" items={scenario.downsideRisks} tone="risk" />
              <InfoList title="확인할 지표" items={scenario.watchPoints} tone="neutral" />
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs font-semibold leading-5 text-slate-600">
              {scenario.disclaimer}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function DirectionalViewCard({ scenario }: { scenario: AiPriceScenarioData }) {
  const { directionalView } = scenario;
  const tone = directionTone[directionalView.leadingSide];
  const probabilities: Array<{ label: DirectionSide; value: number }> = [
    { label: "상방", value: directionalView.upsideProbability },
    { label: "중립", value: directionalView.neutralProbability },
    { label: "하방", value: directionalView.downsideProbability }
  ];

  return (
    <div className={`rounded-lg border ${tone.border} ${tone.bg} p-5`}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-slate-500">Most Likely Direction</p>
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <p className={`text-3xl font-black ${tone.text}`}>{directionalView.leadingSide} 우세</p>
            <span className="mb-1 rounded-md border border-white/80 bg-white/80 px-2.5 py-1 text-xs font-bold text-slate-700">
              신뢰도 {directionalView.confidence}
            </span>
          </div>
          <p className="mt-3 text-sm font-semibold leading-6 text-slate-700">{directionalView.reasoning}</p>
          <p className="mt-3 text-xs font-semibold leading-5 text-slate-500">
            확률은 제공된 지표 기반의 방향성 추정치이며, 실제 수익률이나 미래 가격을 보장하지 않습니다.
          </p>
        </div>

        <div className="grid content-center gap-3">
          {probabilities.map((item) => (
            <DirectionProbabilityBar key={item.label} side={item.label} value={item.value} />
          ))}
        </div>
      </div>
    </div>
  );
}

function DirectionProbabilityBar({ side, value }: { side: DirectionSide; value: number }) {
  const tone = directionTone[side];
  const width = Math.max(4, Math.min(100, Number.isFinite(value) ? value : 0));

  return (
    <div className="rounded-md border border-white/80 bg-white/80 px-3 py-2">
      <div className="flex items-center justify-between gap-3">
        <span className={`text-sm font-black ${tone.text}`}>{side}</span>
        <span className="text-sm font-black tabular-nums text-ink">{Math.round(width)}%</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-slate-100">
        <div className={`h-2 rounded-full ${tone.bar}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function DirectionFactorList({ factors }: { factors: AiDirectionFactor[] }) {
  if (factors.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Contribution Breakdown</p>
          <h3 className="mt-1 text-base font-bold text-ink">방향성 판단 근거</h3>
        </div>
        <p className="text-xs font-semibold text-slate-500">영향도는 제공 지표 안에서의 상대적 크기입니다.</p>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {factors.map((factor) => (
          <DirectionFactorItem key={`${factor.label}-${factor.side}`} factor={factor} />
        ))}
      </div>
    </div>
  );
}

function DirectionFactorItem({ factor }: { factor: AiDirectionFactor }) {
  const tone = directionTone[factor.side];
  const width = Math.max(4, Math.min(100, Number.isFinite(factor.impact) ? factor.impact : 0));

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-ink">{factor.label}</p>
          <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">{factor.detail}</p>
        </div>
        <span className={`rounded-md border ${tone.border} ${tone.bg} px-2.5 py-1 text-xs font-bold ${tone.text}`}>
          {factor.side}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-2 flex-1 rounded-full bg-white">
          <div className={`h-2 rounded-full ${tone.bar}`} style={{ width: `${width}%` }} />
        </div>
        <span className="w-10 text-right text-xs font-black tabular-nums text-slate-700">{Math.round(width)}</span>
      </div>
    </div>
  );
}

function InfoList({
  title,
  items,
  tone
}: {
  title: string;
  items: string[];
  tone: "positive" | "risk" | "neutral";
}) {
  const titleClass =
    tone === "positive" ? "text-teal-900" : tone === "risk" ? "text-red-900" : "text-slate-900";

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4">
      <h3 className={`text-sm font-bold ${titleClass}`}>{title}</h3>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item} className="ml-4 list-disc text-xs font-semibold leading-5 text-slate-600">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
