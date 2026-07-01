"use client";

import { useState } from "react";
import type { DebateAnalysis, DebateArgument } from "@/types/debate";

interface InvestmentDebateCourtProps {
  ticker: string;
}

const strengthLabel: Record<DebateArgument["strength"], string> = {
  high: "강함",
  medium: "보통",
  low: "낮음"
};

const strengthClass: Record<DebateArgument["strength"], string> = {
  high: "border-red-200 bg-red-50 text-red-800",
  medium: "border-amber-200 bg-amber-50 text-amber-800",
  low: "border-slate-200 bg-slate-50 text-slate-700"
};

function SourceBadge({ source }: { source: DebateAnalysis["source"] }) {
  return (
    <span
      className={`rounded-md border px-2.5 py-1 text-xs font-bold ${
        source === "gemini"
          ? "border-blue-200 bg-blue-50 text-blue-800"
          : "border-slate-200 bg-slate-50 text-slate-700"
      }`}
    >
      {source === "gemini" ? "AI 분석" : "규칙 기반 분석"}
    </span>
  );
}

function ArgumentList({ items }: { items: DebateArgument[] }) {
  return (
    <ul className="grid gap-3">
      {items.map((item, index) => (
        <li key={`${item.point}-${index}`} className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <p className="text-sm font-bold leading-6 text-ink">{item.point}</p>
            <span className={`w-fit shrink-0 rounded border px-2 py-0.5 text-[11px] font-bold ${strengthClass[item.strength]}`}>
              근거 {strengthLabel[item.strength]}
            </span>
          </div>
          {item.evidence ? <p className="mt-1 text-xs font-semibold leading-5 text-slate-600">{item.evidence}</p> : null}
          {item.relatedMetric ? (
            <p className="mt-1 text-[11px] font-bold uppercase tracking-normal text-slate-400">{item.relatedMetric}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function InvestmentDebateCourt({ ticker }: InvestmentDebateCourtProps) {
  const [userThesis, setUserThesis] = useState("");
  const [analysis, setAnalysis] = useState<DebateAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCourt = async () => {
    if (loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/stocks/${encodeURIComponent(ticker)}/debate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          userThesis: userThesis.trim() || null
        })
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data) {
        throw new Error(data?.error ?? "투자 아이디어 재판소 분석을 불러오지 못했습니다.");
      }

      setAnalysis(data as DebateAnalysis);
    } catch (courtError) {
      setError(courtError instanceof Error ? courtError.message : "투자 아이디어 재판소 분석을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Investment Debate Court</p>
            <h2 className="mt-1 text-xl font-bold text-ink">투자 아이디어 재판소</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              이 종목을 찬성·반대·중립 관점으로 나누어 핵심 쟁점을 정리합니다. 매수·매도 판단이 아닌 정보 제공용 분석입니다.
            </p>
          </div>
          {analysis ? <SourceBadge source={analysis.source} /> : null}
        </div>
      </div>

      <div className="grid gap-5 p-5">
        <label className="grid gap-2">
          <span className="text-sm font-bold text-slate-700">내 투자 아이디어</span>
          <textarea
            value={userThesis}
            onChange={(event) => setUserThesis(event.target.value)}
            rows={4}
            maxLength={1200}
            placeholder="내 투자 아이디어를 입력하세요. 예: 이 회사는 AI 수요와 높은 FCF 때문에 장기적으로 매력적이라고 생각한다."
            className="resize-none rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-semibold leading-6 text-ink outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
          />
          <span className="text-xs font-semibold text-slate-500">선택 입력입니다. 비워두면 종목 데이터만으로 쟁점을 구성합니다.</span>
        </label>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={openCourt}
            disabled={loading}
            className="inline-flex h-11 items-center justify-center rounded-md bg-slate-950 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-wait disabled:bg-slate-400 sm:w-fit"
          >
            {loading ? "쟁점 정리 중..." : "재판 열기"}
          </button>
          {analysis ? (
            <p className="text-xs font-semibold text-slate-500">
              생성 시각 {new Date(analysis.generatedAt).toLocaleString("ko-KR")}
            </p>
          ) : null}
        </div>

        {error ? (
          <div className="rounded-md border border-red-100 bg-red-50 px-3 py-3 text-sm font-bold text-red-800">{error}</div>
        ) : null}

        {!analysis && !loading ? (
          <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm font-semibold leading-6 text-slate-600">
            재판을 열면 검사, 변호인, 판사가 같은 데이터를 다른 관점에서 해석합니다. Gemini가 없거나 실패해도 규칙 기반 분석을 표시합니다.
          </div>
        ) : null}

        {analysis ? (
          <div className="grid gap-4">
            <article className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-black text-ink">{analysis.coreDebate.title}</h3>
                <SourceBadge source={analysis.source} />
              </div>
              <p className="mt-3 text-sm font-semibold leading-7 text-slate-700">{analysis.coreDebate.summary}</p>
              {analysis.userThesis ? (
                <p className="mt-3 rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-bold leading-5 text-blue-800">
                  입력한 아이디어: {analysis.userThesis}
                </p>
              ) : null}
            </article>

            <div className="grid gap-4 lg:grid-cols-2">
              <article className="rounded-lg border border-red-100 bg-red-50/30 p-5">
                <p className="text-xs font-bold uppercase tracking-normal text-red-700">Bear Case</p>
                <h3 className="mt-1 text-base font-black text-ink">{analysis.prosecutor.title}</h3>
                <p className="mt-2 text-sm font-semibold leading-6 text-red-950">{analysis.prosecutor.thesis}</p>
                <div className="mt-4">
                  <ArgumentList items={analysis.prosecutor.arguments} />
                </div>
              </article>

              <article className="rounded-lg border border-teal-100 bg-teal-50/30 p-5">
                <p className="text-xs font-bold uppercase tracking-normal text-teal-700">Bull Case</p>
                <h3 className="mt-1 text-base font-black text-ink">{analysis.defense.title}</h3>
                <p className="mt-2 text-sm font-semibold leading-6 text-teal-950">{analysis.defense.thesis}</p>
                <div className="mt-4">
                  <ArgumentList items={analysis.defense.arguments} />
                </div>
              </article>
            </div>

            <article className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-normal text-slate-500">Neutral Judge</p>
              <h3 className="mt-1 text-base font-black text-ink">{analysis.judge.title}</h3>
              <p className="mt-3 text-sm font-semibold leading-7 text-slate-700">{analysis.judge.neutralSummary}</p>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div>
                  <h4 className="text-sm font-bold text-ink">현재 데이터로 확인 가능</h4>
                  <ul className="mt-2 grid gap-1.5 text-xs font-semibold leading-5 text-slate-600">
                    {analysis.judge.whatIsSupportedByData.map((item) => (
                      <li key={item}>- {item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">현재 데이터로는 부족</h4>
                  <ul className="mt-2 grid gap-1.5 text-xs font-semibold leading-5 text-slate-600">
                    {analysis.judge.whatIsUncertain.map((item) => (
                      <li key={item}>- {item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <h4 className="text-sm font-bold text-ink">핵심 쟁점</h4>
                <div className="mt-3 grid gap-3">
                  {analysis.keyDisagreements.map((item) => (
                    <div key={item.issue} className="grid gap-2 border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                      <p className="text-sm font-black text-ink">{item.issue}</p>
                      <p className="text-xs font-semibold leading-5 text-teal-700">찬성: {item.bullView}</p>
                      <p className="text-xs font-semibold leading-5 text-red-700">반대: {item.bearView}</p>
                      <p className="text-[11px] font-bold uppercase tracking-normal text-slate-400">확인 지표: {item.dataToWatch}</p>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold leading-6 text-slate-700">
                {analysis.judge.finalNote}
              </p>
            </article>

            <article className="rounded-lg border border-blue-100 bg-blue-50/30 p-5">
              <p className="text-xs font-bold uppercase tracking-normal text-blue-700">Next Metrics</p>
              <h3 className="mt-1 text-base font-black text-ink">다음 확인 지표</h3>
              <div className="mt-4 grid gap-3">
                {analysis.dataNeeded.map((item) => (
                  <div key={`${item.metric}-${item.reason}`} className="border-b border-blue-100 pb-3 last:border-b-0 last:pb-0">
                    <p className="text-sm font-black text-ink">{item.metric}</p>
                    <p className="mt-1 text-xs font-semibold leading-5 text-slate-700">{item.reason}</p>
                    <div className="mt-2 grid gap-1 text-xs font-semibold leading-5 sm:grid-cols-2">
                      <p className="text-teal-700">긍정: {item.positiveSignal}</p>
                      <p className="text-red-700">부정: {item.negativeSignal}</p>
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <div className="rounded-md border border-amber-100 bg-amber-50 px-4 py-3">
              <p className="text-xs font-bold leading-5 text-amber-900">{analysis.disclaimer}</p>
              {analysis.limitations.length > 0 ? (
                <p className="mt-2 text-[11px] font-semibold leading-5 text-amber-800">
                  제한 사항: {analysis.limitations.join(" · ")}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
