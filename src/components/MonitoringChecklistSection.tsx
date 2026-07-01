import { buildMonitoringChecklist } from "@/lib/monitoringChecklist";
import type { ScoringResult, StockData } from "@/types/stock";
import type { MonitoringItem, MonitoringPriority, MonitoringTone } from "@/lib/monitoringChecklist";

interface MonitoringChecklistSectionProps {
  stock: StockData;
  scoring: ScoringResult;
}

const priorityClass: Record<MonitoringPriority, string> = {
  높음: "border-red-200 bg-red-50 text-red-800",
  중간: "border-amber-200 bg-amber-50 text-amber-800",
  낮음: "border-teal-200 bg-teal-50 text-teal-800"
};

const toneClass: Record<MonitoringTone, string> = {
  risk: "border-red-100 bg-red-50/40",
  watch: "border-amber-100 bg-amber-50/40",
  stable: "border-teal-100 bg-teal-50/40"
};

function MonitoringCard({ item }: { item: MonitoringItem }) {
  return (
    <article className={`rounded-lg border p-4 ${toneClass[item.tone]}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-500">{item.category}</p>
          <h3 className="mt-1 text-base font-bold text-ink">{item.label}</h3>
        </div>
        <span className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-bold ${priorityClass[item.priority]}`}>
          우선순위 {item.priority}
        </span>
      </div>

      <dl className="mt-4 grid gap-3 text-sm">
        <div>
          <dt className="text-xs font-bold uppercase tracking-normal text-slate-500">현재 값</dt>
          <dd className="mt-1 font-black tabular-nums text-ink">{item.current}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-normal text-slate-500">다시 볼 조건</dt>
          <dd className="mt-1 font-semibold leading-6 text-slate-700">{item.condition}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-normal text-slate-500">왜 중요한가</dt>
          <dd className="mt-1 font-semibold leading-6 text-slate-600">{item.reason}</dd>
        </div>
      </dl>

      <div className="mt-4 rounded-md border border-white/80 bg-white/70 px-3 py-2 text-xs font-bold text-slate-600">
        확인 타이밍: {item.nextCheck}
      </div>
    </article>
  );
}

export function MonitoringChecklistSection({ stock, scoring }: MonitoringChecklistSectionProps) {
  const items = buildMonitoringChecklist(stock, scoring);
  const highCount = items.filter((item) => item.priority === "높음").length;
  const mediumCount = items.filter((item) => item.priority === "중간").length;
  const summary =
    highCount > 0
      ? `우선 확인할 지표가 ${highCount}개 있습니다.`
      : mediumCount > 0
        ? `중간 우선순위 지표 ${mediumCount}개를 다음 실적 때 확인하세요.`
        : "현재는 핵심 지표가 비교적 안정적인 흐름입니다.";

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="border-b border-line bg-slate-50/70 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-normal text-muted">Monitoring Checklist</p>
            <h2 className="mt-1 text-xl font-bold text-ink">다음에 확인할 지표</h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-600">
              현재 진단이 흔들릴 수 있는 조건을 우선순위와 확인 타이밍으로 정리합니다.
            </p>
          </div>
          <span className="w-fit rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700">
            {summary}
          </span>
        </div>
      </div>

      <div className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <MonitoringCard key={`${item.category}-${item.label}`} item={item} />
        ))}
      </div>
    </section>
  );
}
