"use client";

import { useState } from "react";

interface AiAnalysisData {
  summary: string;
  strengths: string[];
  risks: string[];
  trendAnalysis: string;
  monitoringPoints: string[];
  finalComment: string;
}

interface AiAnalysisSectionProps {
  ticker: string;
  fallbackExplanation: string;
  hasApiKey: boolean;
}

export function AiAnalysisSection({
  ticker,
  fallbackExplanation,
  hasApiKey
}: AiAnalysisSectionProps) {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AiAnalysisData | null>(null);
  const [error, setError] = useState(false);

  async function loadAnalysis() {
    if (!hasApiKey || loading || analysis) {
      return;
    }

    setLoading(true);
    setError(false);

    try {
      const res = await fetch(`/api/stocks/${encodeURIComponent(ticker)}/analysis`);
      if (!res.ok) {
        throw new Error("Failed to fetch AI analysis");
      }
      const data = await res.json();
      if (data.aiAnalysis) {
        try {
          const parsed = typeof data.aiAnalysis === "string" ? JSON.parse(data.aiAnalysis) : data.aiAnalysis;
          setAnalysis(parsed);
        } catch (parseErr) {
          console.error("JSON parsing error for AI analysis", parseErr);
          setError(true);
        }
      } else {
        setError(true);
      }
    } catch (err) {
      console.error("Error loading AI report client-side:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  const renderLoadButton = (label = "Gemini 심층 분석 보기") => (
    <button
      type="button"
      onClick={loadAnalysis}
      disabled={loading}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-blue-200 bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-wait disabled:bg-blue-300 sm:w-auto"
    >
      {label}
    </button>
  );

  const renderManualLoadPrompt = () => (
    <div className="mt-5 rounded-lg border border-blue-100 bg-blue-50/60 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="text-sm font-bold text-blue-950">Gemini 분석은 요청할 때만 생성됩니다</h4>
          <p className="mt-1 text-xs leading-relaxed text-blue-800">
            버튼을 누르면 Gemini API를 호출해 심층 보고서를 만듭니다. 보지 않을 때는 토큰을 사용하지 않습니다.
          </p>
        </div>
        {renderLoadButton()}
      </div>
    </div>
  );

  // Case 1: No API Key Configured
  if (!hasApiKey) {
    return (
      <div>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-700">{fallbackExplanation}</p>
        <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex gap-3">
            <svg
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <div>
              <h4 className="text-sm font-bold text-amber-900">AI 심층 진단 보고서 활성화 안내</h4>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                프로젝트 루트의 <code>.env.local</code> 파일에 <code>GEMINI_API_KEY</code>를 설정하면 다년도 트렌드 분석과 재무 진단 보고서를 불러올 수 있습니다.
              </p>
              <div className="mt-2.5 flex gap-2">
                <span className="inline-block rounded border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                  구현 모델: gemini-2.5-flash
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Manual Gemini Load Prompt
  if (!loading && !analysis && !error) {
    return (
      <div>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-700">{fallbackExplanation}</p>
        {renderManualLoadPrompt()}
      </div>
    );
  }

  // Case 3: Loading State (Premium Shimmer Skeleton)
  if (loading) {
    return (
      <div className="mt-4 max-w-3xl border-t border-slate-100 pt-4">
        <div className="mb-4 inline-flex items-center gap-1.5 rounded-md border border-blue-100 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
          <svg className="h-3.5 w-3.5 animate-spin text-blue-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Gemini AI 보고서 분석 및 생성 중...
        </div>
        <div className="animate-pulse space-y-4">
          <div className="space-y-2">
            <div className="h-4 w-1/4 rounded bg-slate-200/80" />
            <div className="h-3 w-full rounded bg-slate-200/50" />
            <div className="h-3 w-5/6 rounded bg-slate-200/50" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-32 rounded-lg bg-slate-200/40" />
            <div className="h-32 rounded-lg bg-slate-200/40" />
          </div>
        </div>
      </div>
    );
  }

  // Case 4: Error Fallback
  if (error || !analysis) {
    return (
      <div>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-700">{fallbackExplanation}</p>
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50/60 p-4">
          <div className="flex gap-3">
            <svg
              className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <div>
              <h4 className="text-sm font-bold text-red-800">AI 심층 진단 로드 실패</h4>
              <p className="mt-1 text-xs text-red-700 leading-relaxed">
                Gemini API 호출 중 금지된 키워드(투자 권유 등)가 감지되었거나, 일시적인 오류가 발생했습니다. 규칙 기반 기본 분석 결과를 대신 표시합니다.
              </p>
              <div className="mt-3">{renderLoadButton("다시 불러오기")}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Case 5: Load Success (Structured JSON Layout)
  return (
    <div className="mt-4 max-w-3xl border-t border-slate-100 pt-4 transition-all duration-500 ease-in-out space-y-4">
      <div className="mb-1 inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
        Gemini AI 심층 분석 보고서 (정형 분석)
      </div>

      {/* 1. 종합 진단 요약 */}
      <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-5">
        <h4 className="mb-2 text-sm font-bold text-slate-900">종합 진단 요약</h4>
        <p className="text-sm leading-relaxed text-slate-700">{analysis.summary}</p>
      </div>

      {/* 2. 주요 강점 & 리스크 (2열 그리드) */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 강점 */}
        <div className="rounded-lg border border-teal-100 bg-teal-50/40 p-5">
          <h4 className="mb-3 text-sm font-bold text-teal-900">주요 강점</h4>
          <ul className="space-y-2">
            {analysis.strengths.map((str, i) => (
              <li key={i} className="text-xs leading-relaxed text-slate-700 list-disc ml-4">
                {str}
              </li>
            ))}
          </ul>
        </div>

        {/* 리스크 */}
        <div className="rounded-lg border border-rose-100 bg-rose-50/40 p-5">
          <h4 className="mb-3 text-sm font-bold text-rose-900">주요 리스크</h4>
          <ul className="space-y-2">
            {analysis.risks.map((risk, i) => (
              <li key={i} className="text-xs leading-relaxed text-slate-700 list-disc ml-4">
                {risk}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 3. 5개년 추이 해석 */}
      <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-5">
        <h4 className="mb-2 text-sm font-bold text-slate-900">5개년 재무 추이 해석</h4>
        <p className="text-sm leading-relaxed text-slate-700">{analysis.trendAnalysis}</p>
      </div>

      {/* 4. 투자 모니터링 포인트 */}
      <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-5">
        <h4 className="mb-3 text-sm font-bold text-slate-900">모니터링 포인트</h4>
        <ul className="space-y-2">
          {analysis.monitoringPoints.map((point, i) => (
            <li key={i} className="text-xs leading-relaxed text-slate-700 list-disc ml-4">
              {point}
            </li>
          ))}
        </ul>
      </div>

      {/* 5. 최종 코멘트 및 경고 고지 */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h4 className="mb-2 text-sm font-bold text-slate-900">최종 코멘트</h4>
        <p className="text-sm leading-relaxed text-slate-700 mb-1">{analysis.finalComment}</p>
      </div>
    </div>
  );
}
