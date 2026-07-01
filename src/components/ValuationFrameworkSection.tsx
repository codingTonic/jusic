import type { ValuationFramework } from "@/lib/valuationFramework";

interface ValuationFrameworkSectionProps {
  framework: ValuationFramework;
}

const toneClass: Record<ValuationFramework["tone"], string> = {
  growth: "border-blue-200 bg-blue-50 text-blue-800",
  asset: "border-indigo-200 bg-indigo-50 text-indigo-800",
  cashflow: "border-teal-200 bg-teal-50 text-teal-800",
  cyclical: "border-amber-200 bg-amber-50 text-amber-800",
  balanced: "border-slate-200 bg-slate-50 text-slate-700"
};

const roleClass: Record<ValuationFramework["metricFocus"][number]["role"], string> = {
  주요: "border-teal-200 bg-teal-50 text-teal-800",
  보조: "border-blue-200 bg-blue-50 text-blue-800",
  주의: "border-red-200 bg-red-50 text-red-800"
};

export function ValuationFrameworkSection({ framework }: ValuationFrameworkSectionProps) {
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Valuation Framework</p>
            <h2 className="mt-1 text-xl font-bold text-ink">업종별 가치평가 기준</h2>
          </div>
          <span className={`w-fit rounded-md border px-3 py-1 text-xs font-bold ${toneClass[framework.tone]}`}>
            {framework.category}
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <div>
            <p className="text-xs font-bold text-slate-500">적용 모델</p>
            <h3 className="mt-1 text-lg font-black text-ink">{framework.model}</h3>
            <p className="mt-3 text-sm font-semibold leading-6 text-slate-600">{framework.reason}</p>

            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <p className="text-xs font-bold uppercase tracking-normal text-slate-500">주요 평가법</p>
                <ul className="mt-2 space-y-2 text-sm font-semibold leading-6 text-slate-700">
                  {framework.primaryMethods.map((method) => (
                    <li key={method} className="border-l-2 border-teal-300 pl-3">
                      {method}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-normal text-slate-500">교차검증</p>
                <ul className="mt-2 space-y-2 text-sm font-semibold leading-6 text-slate-700">
                  {framework.supportingMethods.map((method) => (
                    <li key={method} className="border-l-2 border-blue-300 pl-3">
                      {method}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-md border border-line">
            <div className="grid grid-cols-[1fr_auto] border-b border-line bg-slate-50 px-4 py-3 text-xs font-bold uppercase tracking-normal text-slate-500">
              <span>현재 화면에서 우선 볼 지표</span>
              <span>역할</span>
            </div>
            <div className="divide-y divide-slate-100">
              {framework.metricFocus.map((item) => (
                <div key={item.label} className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-ink">{item.label}</p>
                      <p className="font-black tabular-nums text-slate-700">{item.value}</p>
                    </div>
                    <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">{item.description}</p>
                  </div>
                  <span className={`w-fit rounded-md border px-2.5 py-1 text-xs font-bold ${roleClass[item.role]}`}>
                    {item.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <p className="text-xs font-bold uppercase tracking-normal text-slate-500">해석 주의</p>
          <div className="mt-2 grid gap-2 text-sm font-semibold leading-6 text-slate-600 sm:grid-cols-2">
            {framework.cautions.map((caution) => (
              <p key={caution} className="border-l-2 border-amber-300 pl-3">
                {caution}
              </p>
            ))}
            <p className="border-l-2 border-slate-300 pl-3">
              기본 산식은 규칙 기반이며, 상세 화면에서는 비교군이 있을 때 밸류에이션 점수를 동종업계 중앙값 기준으로 보정합니다.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
