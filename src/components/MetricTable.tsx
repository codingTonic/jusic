import { compactNumber, percent, ratio } from "@/lib/format";
import type { MetricStatus, StockData } from "@/types/stock";

interface MetricRow {
  label: string;
  value: string;
  status: MetricStatus;
  description: string;
}

const statusClass: Record<MetricStatus, string> = {
  좋음: "bg-teal-50 text-teal-800 ring-teal-100",
  보통: "bg-amber-50 text-amber-800 ring-amber-100",
  주의: "bg-red-50 text-red-800 ring-red-100"
};

const rateStatus = (
  value: number | null,
  goodThreshold: number,
  normalThreshold: number,
  higherIsBetter = true
): MetricStatus => {
  if (value === null || !Number.isFinite(value)) return "주의";

  if (higherIsBetter) {
    if (value >= goodThreshold) return "좋음";
    if (value >= normalThreshold) return "보통";
    return "주의";
  }

  if (value <= goodThreshold) return "좋음";
  if (value <= normalThreshold) return "보통";
  return "주의";
};

const positiveNumberStatus = (value: number | null): MetricStatus => {
  if (value === null || !Number.isFinite(value)) return "주의";
  if (value > 0) return "좋음";
  if (value === 0) return "보통";
  return "주의";
};

const buildRows = (stock: StockData): MetricRow[] => {
  const { metrics, currency } = stock;

  return [
    {
      label: "Trailing PER",
      value: ratio(metrics.per),
      status: rateStatus(metrics.per, 20, 35, false),
      description: "최근 확정 순이익 기준 가격 부담입니다."
    },
    {
      label: "Forward PER",
      value: ratio(metrics.forwardPer ?? null),
      status: rateStatus(metrics.forwardPer ?? null, 25, 40, false),
      description: "향후 예상 순이익 기준 가격 부담입니다. 실적 전망이 바뀌면 함께 변합니다."
    },
    {
      label: "PBR",
      value: ratio(metrics.pbr),
      status: rateStatus(metrics.pbr, 3, 8, false),
      description: "순자산 대비 가격 수준입니다."
    },
    {
      label: "PSR",
      value: ratio(metrics.psr),
      status: rateStatus(metrics.psr, 3, 7, false),
      description: "매출 대비 가격 부담입니다."
    },
    {
      label: "ROE",
      value: percent(metrics.roe),
      status: rateStatus(metrics.roe, 0.15, 0.05),
      description: "자본 효율성과 수익 창출력을 봅니다."
    },
    {
      label: "영업이익률",
      value: percent(metrics.operatingMargin),
      status: rateStatus(metrics.operatingMargin, 0.2, 0.03),
      description: "본업 수익성의 핵심 지표입니다."
    },
    {
      label: "순이익률",
      value: percent(metrics.netMargin),
      status: rateStatus(metrics.netMargin, 0.15, 0),
      description: "최종 이익률 수준입니다."
    },
    {
      label: "매출 성장률 YoY",
      value: percent(metrics.revenueGrowthYoY),
      status: rateStatus(metrics.revenueGrowthYoY, 0.1, 0),
      description: "전년 대비 매출 성장 속도입니다."
    },
    {
      label: "EPS 성장률 YoY",
      value: percent(metrics.epsGrowthYoY),
      status: rateStatus(metrics.epsGrowthYoY, 0.1, 0),
      description: "주당순이익 성장 속도입니다."
    },
    {
      label: "FCF Yield",
      value: percent(metrics.fcfYield),
      status: rateStatus(metrics.fcfYield, 0.04, 0.02),
      description: "시가총액 대비 잉여현금흐름 매력입니다."
    },
    {
      label: "부채비율",
      value: ratio(metrics.debtToEquity),
      status: rateStatus(metrics.debtToEquity, 1, 2, false),
      description: "자기자본 대비 부채 부담입니다."
    },
    {
      label: "이자보상배율",
      value: ratio(metrics.interestCoverage),
      status: rateStatus(metrics.interestCoverage, 8, 2),
      description: "영업이익으로 이자를 감당하는 능력입니다."
    },
    {
      label: "영업현금흐름",
      value: compactNumber(metrics.operatingCashFlow, currency),
      status: positiveNumberStatus(metrics.operatingCashFlow),
      description: "영업활동에서 발생한 현금입니다."
    },
    {
      label: "FCF",
      value: compactNumber(metrics.freeCashFlow, currency),
      status: positiveNumberStatus(metrics.freeCashFlow),
      description: "자유롭게 활용 가능한 잉여현금흐름입니다."
    }
  ];
};

export function MetricTable({ stock, dataLabel = "예시 데이터" }: { stock: StockData; dataLabel?: string }) {
  const rows = buildRows(stock);

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-white shadow-card">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="px-5 pt-5">
          <h2 className="text-lg font-bold text-ink">핵심 지표</h2>
          <p className="mt-1 text-sm text-muted">데이터 기준일: {stock.dataDate} · {dataLabel}</p>
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="min-w-[760px] w-full border-separate border-spacing-0 text-left text-sm">
          <thead className="bg-slate-50">
            <tr className="text-xs uppercase text-slate-500">
              <th className="border-y border-line px-5 py-3 font-bold">지표</th>
              <th className="border-y border-line px-3 py-3 font-bold">값</th>
              <th className="border-y border-line px-3 py-3 font-bold">상태</th>
              <th className="border-y border-line px-3 py-3 font-bold">설명</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="transition hover:bg-slate-50/80">
                <td className="border-b border-slate-100 px-5 py-3 font-bold text-ink">{row.label}</td>
                <td className="border-b border-slate-100 px-3 py-3 font-semibold text-slate-700">{row.value}</td>
                <td className="border-b border-slate-100 px-3 py-3">
                  <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-bold ring-1 ${statusClass[row.status]}`}>
                    {row.status}
                  </span>
                </td>
                <td className="border-b border-slate-100 px-3 py-3 text-slate-600">{row.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
