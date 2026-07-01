"use client";

import { useMemo, useState } from "react";
import { StockChart } from "@/components/StockChart";
import type { CurrencyCode, StockHistorical } from "@/types/stock";

interface FinancialTrendSectionProps {
  historical: StockHistorical;
  currency: CurrencyCode;
}

type TrendMode = "annual" | "quarterly";

const modeOptions: { label: string; value: TrendMode }[] = [
  { label: "연간", value: "annual" },
  { label: "분기", value: "quarterly" }
];

const chartHelp = {
  revenue: {
    label: "매출",
    description: "회사가 제품이나 서비스를 팔아서 벌어들인 전체 금액입니다. 아직 비용을 빼기 전의 사업 규모를 보여줍니다.",
    hint: "꾸준히 늘면 수요와 사업 규모가 커지는 신호로 볼 수 있습니다."
  },
  operatingIncome: {
    label: "영업이익",
    description: "매출에서 원가, 인건비, 판매비 같은 본업 비용을 뺀 이익입니다. 회사의 본업이 실제로 돈을 버는지 보는 지표입니다.",
    hint: "매출과 함께 늘면 성장과 수익성이 같이 좋아지는 흐름입니다."
  },
  freeCashFlow: {
    label: "FCF",
    description: "Free Cash Flow의 줄임말로, 사업 운영과 투자에 필요한 돈을 쓰고 남은 현금입니다.",
    hint: "플러스가 안정적이면 배당, 자사주 매입, 부채 상환 여력이 좋다고 볼 수 있습니다."
  },
  per: {
    label: "Trailing PER",
    description: "주가가 최근 확정 순이익 대비 몇 배 수준인지 보여주는 가격 지표입니다.",
    hint: "낮다고 항상 싸고 높다고 항상 비싼 것은 아니며, 성장률과 업종 평균을 함께 봐야 합니다."
  }
};

const beginnerGuides = {
  revenue: {
    watchPoint: "막대 하나의 크기보다 여러 기간에 걸쳐 매출이 꾸준히 늘고 있는지를 봅니다. 분기 차트에서는 계절성 때문에 같은 분기를 전년과 비교하는 관점도 필요합니다.",
    goodFlow: "완만하더라도 우상향 흐름이 이어지면 제품 수요나 시장 점유율이 커지고 있다는 신호로 볼 수 있습니다.",
    cautionFlow: "매출이 여러 기간 정체되거나 꺾이면 성장 둔화 가능성을 확인해야 합니다. 특히 비용은 늘어나는데 매출이 멈추면 이익률이 압박받을 수 있습니다.",
    commonMisread: "매출이 크다고 항상 좋은 회사는 아닙니다. 매출이 커도 이익이 남지 않거나 현금이 부족하면 투자 매력은 낮아질 수 있습니다."
  },
  operatingIncome: {
    watchPoint: "매출이 늘 때 영업이익도 함께 늘어나는지를 봅니다. 둘이 같이 움직이면 본업이 건강하게 성장하고 있다는 의미에 가깝습니다.",
    goodFlow: "매출보다 영업이익이 더 빠르게 늘면 비용 효율이 좋아지고 있거나 가격 결정력이 강해지고 있다는 신호일 수 있습니다.",
    cautionFlow: "매출은 늘지만 영업이익이 줄면 원가, 인건비, 마케팅비, 연구개발비 부담이 커졌는지 확인해야 합니다.",
    commonMisread: "영업이익이 한 번 크게 튄 것만으로 판단하면 안 됩니다. 일회성 비용 절감이나 회계 효과가 섞였을 수 있어 반복성이 중요합니다."
  },
  freeCashFlow: {
    watchPoint: "회사가 실제로 남기는 현금이 플러스인지, 그리고 그 흐름이 반복되는지를 봅니다. 이익보다 현금흐름이 더 보수적인 확인 지표가 될 때가 많습니다.",
    goodFlow: "FCF가 꾸준히 플러스면 배당, 자사주 매입, 부채 상환, 재투자 여력이 생깁니다.",
    cautionFlow: "FCF가 자주 음수로 내려가면 성장을 위해 현금을 많이 쓰고 있거나 본업에서 현금 창출력이 약해졌을 수 있습니다.",
    commonMisread: "FCF 음수가 항상 나쁜 것은 아닙니다. 대규모 설비투자처럼 미래 성장을 위한 지출일 수 있으니 투자 목적과 회수 가능성을 함께 봐야 합니다."
  },
  per: {
    watchPoint: "Trailing PER이 높아지는지 낮아지는지만 보지 말고, 이익 성장 속도와 함께 봅니다. 시장이 현재 확인된 이익을 얼마나 비싸게 보고 있는지 확인하는 지표입니다.",
    goodFlow: "이익이 늘면서 PER이 과도하게 높지 않게 유지되면 가격 부담이 완화되는 흐름으로 볼 수 있습니다.",
    cautionFlow: "PER이 빠르게 높아지는데 이익 성장 근거가 약하면 기대가 앞서간 상태일 수 있습니다.",
    commonMisread: "PER이 낮다고 항상 싸고, 높다고 항상 비싼 것은 아닙니다. 업종 평균, 성장률, 경기 사이클에 따라 적정 수준이 달라집니다."
  }
};

export function FinancialTrendSection({ historical, currency }: FinancialTrendSectionProps) {
  const hasQuarterlyData = Boolean(
    historical.quarterly &&
      (historical.quarterly.revenue.length > 0 ||
        historical.quarterly.operatingIncome.length > 0 ||
        historical.quarterly.freeCashFlow.length > 0 ||
        historical.quarterly.per.length > 0)
  );
  const [mode, setMode] = useState<TrendMode>("annual");
  const activeMode = hasQuarterlyData ? mode : "annual";

  const chartConfig = useMemo(() => {
    if (activeMode === "quarterly" && historical.quarterly) {
      return {
        label: "최근 20개 분기",
        xKey: "period" as const,
        charts: [
          {
            title: "최근 분기 매출 추세",
            data: historical.quarterly.revenue,
            valueFormat: "currency" as const,
            currency,
            stroke: "#2563eb",
            help: chartHelp.revenue,
            beginnerGuide: beginnerGuides.revenue
          },
          {
            title: "최근 분기 영업이익 추세",
            data: historical.quarterly.operatingIncome,
            valueFormat: "currency" as const,
            currency,
            stroke: "#0f766e",
            help: chartHelp.operatingIncome,
            beginnerGuide: beginnerGuides.operatingIncome
          },
          {
            title: "최근 분기 FCF 추세",
            data: historical.quarterly.freeCashFlow,
            valueFormat: "currency" as const,
            currency,
            stroke: "#7c3aed",
            help: chartHelp.freeCashFlow,
            beginnerGuide: beginnerGuides.freeCashFlow
          },
          {
            title: "최근 분기 Trailing PER 추세",
            data: historical.quarterly.per,
            valueFormat: "ratio" as const,
            stroke: "#b7791f",
            help: chartHelp.per,
            beginnerGuide: beginnerGuides.per
          }
        ]
      };
    }

    return {
      label: "최근 5년",
      xKey: "year" as const,
      charts: [
        {
          title: "최근 5년 매출 추세",
          data: historical.revenue,
          valueFormat: "currency" as const,
          currency,
          stroke: "#2563eb",
          help: chartHelp.revenue,
          beginnerGuide: beginnerGuides.revenue
        },
        {
          title: "최근 5년 영업이익 추세",
          data: historical.operatingIncome,
          valueFormat: "currency" as const,
          currency,
          stroke: "#0f766e",
          help: chartHelp.operatingIncome,
          beginnerGuide: beginnerGuides.operatingIncome
        },
        {
          title: "최근 5년 FCF 추세",
          data: historical.freeCashFlow,
          valueFormat: "currency" as const,
          currency,
          stroke: "#7c3aed",
          help: chartHelp.freeCashFlow,
          beginnerGuide: beginnerGuides.freeCashFlow
        },
        {
          title: "최근 5년 Trailing PER 추세",
          data: historical.per,
          valueFormat: "ratio" as const,
          stroke: "#b7791f",
          help: chartHelp.per,
          beginnerGuide: beginnerGuides.per
        }
      ]
    };
  }, [activeMode, currency, historical]);

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-normal text-muted">Financial Trend</p>
          <h2 className="mt-1 text-xl font-bold text-ink">차트 영역</h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-semibold text-muted">
            {chartConfig.label} · {currency}
          </p>
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-1 shadow-card">
            {modeOptions.map((option) => {
              const isActive = activeMode === option.value;
              const isDisabled = option.value === "quarterly" && !hasQuarterlyData;

              return (
                <button
                  key={option.value}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => setMode(option.value)}
                  className={`h-8 rounded px-3 text-xs font-bold transition ${
                    isActive
                      ? "bg-slate-950 text-white"
                      : "text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {chartConfig.charts.map((chart) => (
          <StockChart
            key={chart.title}
            title={chart.title}
            data={chart.data}
            valueFormat={chart.valueFormat}
            currency={chart.currency}
            stroke={chart.stroke}
            xKey={chartConfig.xKey}
            help={chart.help}
            beginnerGuide={chart.beginnerGuide}
          />
        ))}
      </div>
    </section>
  );
}
