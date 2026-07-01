import type { Rating, ScoreBreakdown, ScoreBreakdownItem, ScoringResult, StockMetrics } from "@/types/stock";

export interface PeerValuationBenchmark {
  peerCount: number;
  perMedian: number | null;
  psrMedian: number | null;
  fcfYieldMedian: number | null;
  revenueGrowthMedian: number | null;
}

interface ScoringInput {
  metrics: StockMetrics;
  sector?: string;
  industry?: string;
  businessRisks?: string[];
  peerBenchmark?: PeerValuationBenchmark | null;
}

interface PeerValuationAdjustment {
  applied: boolean;
  peerCount: number;
  baseValuationScore: number;
  adjustedValuationScore: number;
  delta: number;
  summary: string;
  signals: string[];
}

const clampScore = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

const median = (values: number[]) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
};

const collectNumbers = (metrics: StockMetrics[], selector: (item: StockMetrics) => number | null) =>
  metrics.map(selector).filter(isNumber);

const getValuationPer = (metrics: StockMetrics) => metrics.per ?? metrics.forwardPer ?? null;
const getValuationPerLabel = (metrics: StockMetrics) => {
  if (isNumber(metrics.per)) return "Trailing PER";
  if (isNumber(metrics.forwardPer)) return "Forward PER";
  return "PER";
};

const roundImpact = (value: number) => {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
};

const formatPercent = (value: number | null | undefined) => (isNumber(value) ? `${(value * 100).toFixed(1)}%` : "데이터 없음");

const formatMultiple = (value: number | null | undefined) => (isNumber(value) ? `${value.toFixed(2)}x` : "데이터 없음");

const getComponentTone = (score: number): ScoreBreakdownItem["tone"] => {
  if (score >= 70) return "positive";
  if (score >= 50) return "neutral";
  return "negative";
};

const getImpactTone = (impact: number): ScoreBreakdownItem["tone"] => {
  if (impact >= 1) return "positive";
  if (impact <= -1) return "negative";
  return "neutral";
};

const getRiskImpactTone = (impact: number): ScoreBreakdownItem["tone"] => {
  if (impact > 0) return "negative";
  if (impact < 0) return "positive";
  return "neutral";
};

export const buildPeerValuationBenchmark = (peerMetrics: StockMetrics[]): PeerValuationBenchmark | null => {
  const usablePeerMetrics = peerMetrics.filter((metrics) =>
    [getValuationPer(metrics), metrics.psr, metrics.fcfYield, metrics.revenueGrowthYoY].some(isNumber)
  );

  if (usablePeerMetrics.length < 2) {
    return null;
  }

  return {
    peerCount: usablePeerMetrics.length,
    perMedian: median(collectNumbers(usablePeerMetrics, getValuationPer)),
    psrMedian: median(collectNumbers(usablePeerMetrics, (metrics) => metrics.psr)),
    fcfYieldMedian: median(collectNumbers(usablePeerMetrics, (metrics) => metrics.fcfYield)),
    revenueGrowthMedian: median(collectNumbers(usablePeerMetrics, (metrics) => metrics.revenueGrowthYoY))
  };
};

const scoreRoe = (value: number | null) => {
  if (!isNumber(value)) return 30;
  if (value >= 0.25) return 100;
  if (value >= 0.15) return 85;
  if (value >= 0.1) return 70;
  if (value >= 0.05) return 50;
  if (value >= 0) return 30;
  return 10;
};

const scoreOperatingMargin = (value: number | null) => {
  if (!isNumber(value)) return 25;
  if (value >= 0.3) return 100;
  if (value >= 0.2) return 85;
  if (value >= 0.1) return 65;
  if (value >= 0.03) return 45;
  if (value >= 0) return 25;
  return 5;
};

const scoreGrowthRate = (value: number | null) => {
  if (!isNumber(value)) return 35;
  if (value >= 0.3) return 100;
  if (value >= 0.2) return 85;
  if (value >= 0.1) return 70;
  if (value >= 0.03) return 50;
  if (value >= 0) return 35;
  return 10;
};

const scorePer = (value: number | null) => {
  if (!isNumber(value) || value <= 0) return 30;
  if (value <= 10) return 90;
  if (value <= 20) return 75;
  if (value <= 30) return 55;
  if (value <= 50) return 30;
  return 10;
};

const scorePsr = (value: number | null) => {
  if (!isNumber(value)) return 30;
  if (value <= 1) return 90;
  if (value <= 3) return 75;
  if (value <= 7) return 50;
  if (value <= 12) return 30;
  return 10;
};

const scoreFcfYield = (value: number | null) => {
  if (!isNumber(value)) return 30;
  if (value >= 0.06) return 90;
  if (value >= 0.04) return 75;
  if (value >= 0.02) return 55;
  if (value >= 0) return 30;
  return 10;
};

const relativeLowerMultipleDelta = (value: number | null, peerMedian: number | null, label: string) => {
  if (!isNumber(value) || !isNumber(peerMedian) || peerMedian <= 0 || value <= 0) {
    return { delta: 0, signal: null };
  }

  const relative = value / peerMedian;

  if (relative <= 0.75) {
    return { delta: 12, signal: `${label}이 동종업계 중앙값보다 25% 이상 낮아 가격 부담이 낮습니다.` };
  }
  if (relative <= 0.95) {
    return { delta: 6, signal: `${label}이 동종업계 중앙값보다 낮습니다.` };
  }
  if (relative <= 1.15) {
    return { delta: 0, signal: `${label}은 동종업계 중앙값과 비슷합니다.` };
  }
  if (relative <= 1.4) {
    return { delta: -8, signal: `${label}이 동종업계 중앙값보다 높아 가격 부담이 있습니다.` };
  }

  return { delta: -14, signal: `${label}이 동종업계 중앙값보다 40% 이상 높아 가격 부담이 큽니다.` };
};

const relativeHigherYieldDelta = (value: number | null, peerMedian: number | null) => {
  if (!isNumber(value) || !isNumber(peerMedian)) {
    return { delta: 0, signal: null };
  }

  if (peerMedian <= 0) {
    if (value > 0) {
      return { delta: 8, signal: "FCF Yield가 플러스라 현금흐름 기준으로 비교군 대비 우위가 있습니다." };
    }
    if (value < 0) {
      return { delta: -8, signal: "FCF Yield가 마이너스라 현금흐름 기준으로 비교군 대비 열위입니다." };
    }

    return { delta: 0, signal: "FCF Yield는 동종업계 중앙값과 비슷합니다." };
  }

  const relative = value / peerMedian;

  if (relative >= 1.5) {
    return { delta: 12, signal: "FCF Yield가 동종업계 중앙값보다 50% 이상 높아 현금흐름 매력이 큽니다." };
  }
  if (relative >= 1.1) {
    return { delta: 6, signal: "FCF Yield가 동종업계 중앙값보다 높습니다." };
  }
  if (relative >= 0.8) {
    return { delta: 0, signal: "FCF Yield는 동종업계 중앙값과 비슷합니다." };
  }
  if (relative >= 0.4) {
    return { delta: -7, signal: "FCF Yield가 동종업계 중앙값보다 낮아 현금흐름 매력이 제한적입니다." };
  }

  return { delta: -12, signal: "FCF Yield가 동종업계 중앙값보다 크게 낮아 현금흐름 기준 부담이 큽니다." };
};

const relativeGrowthDelta = (value: number | null, peerMedian: number | null) => {
  if (!isNumber(value) || !isNumber(peerMedian)) {
    return { delta: 0, signal: null };
  }

  const gap = value - peerMedian;

  if (gap >= 0.08) {
    return { delta: 5, signal: "매출 성장률이 동종업계 중앙값보다 높아 높은 배수 부담을 일부 완화합니다." };
  }
  if (gap <= -0.05) {
    return { delta: -5, signal: "매출 성장률이 동종업계 중앙값보다 낮아 같은 가격 배수도 더 부담스럽게 봅니다." };
  }

  return { delta: 0, signal: "매출 성장률은 동종업계 중앙값과 비슷합니다." };
};

const buildPeerValuationAdjustment = (
  metrics: StockMetrics,
  baseValuationScore: number,
  benchmark: PeerValuationBenchmark | null | undefined
): PeerValuationAdjustment | null => {
  if (!benchmark || benchmark.peerCount < 2) {
    return null;
  }

  const per = relativeLowerMultipleDelta(getValuationPer(metrics), benchmark.perMedian, getValuationPerLabel(metrics));
  const psr = relativeLowerMultipleDelta(metrics.psr, benchmark.psrMedian, "PSR");
  const fcfYield = relativeHigherYieldDelta(metrics.fcfYield, benchmark.fcfYieldMedian);
  const growth = relativeGrowthDelta(metrics.revenueGrowthYoY, benchmark.revenueGrowthMedian);
  const weightedDelta = per.delta * 0.4 + psr.delta * 0.25 + fcfYield.delta * 0.25 + growth.delta * 0.1;
  const delta = Math.max(-18, Math.min(18, Math.round(weightedDelta)));
  const adjustedValuationScore = clampScore(baseValuationScore + delta);
  const signals = [per.signal, psr.signal, fcfYield.signal, growth.signal].filter((signal): signal is string => Boolean(signal));
  const summary =
    delta > 0
      ? `동종업계 중앙값 대비 가격 부담과 현금흐름이 양호해 밸류에이션 점수를 ${delta}점 보정했습니다.`
      : delta < 0
        ? `동종업계 중앙값 대비 가격 부담이 커 밸류에이션 점수를 ${Math.abs(delta)}점 낮췄습니다.`
        : "동종업계 중앙값과 비슷해 밸류에이션 점수 보정은 중립입니다.";

  return {
    applied: true,
    peerCount: benchmark.peerCount,
    baseValuationScore,
    adjustedValuationScore,
    delta,
    summary,
    signals
  };
};

const scoreCashflow = (metrics: StockMetrics) => {
  const fcf = metrics.freeCashFlow;
  const ocf = metrics.operatingCashFlow;

  if (!isNumber(fcf) || !isNumber(ocf)) return 40;
  if (fcf > 0 && ocf > 0) return 85;
  if (fcf <= 0 && ocf > 0) return 50;
  if (fcf < 0 && ocf < 0) return 15;
  return 40;
};

const scoreDebtToEquity = (value: number | null) => {
  if (!isNumber(value)) return 50;
  if (value <= 0.3) return 100;
  if (value <= 1) return 80;
  if (value <= 2) return 50;
  return 20;
};

const scoreInterestCoverage = (value: number | null) => {
  if (!isNumber(value)) return 50;
  if (value >= 8) return 100;
  if (value >= 4) return 80;
  if (value >= 2) return 50;
  return 20;
};

const getRating = (attractivenessScore: number, riskScore: number): Rating => {
  if (attractivenessScore >= 75 && riskScore <= 45) return "우량 후보";
  if (attractivenessScore >= 60 && riskScore <= 60) return "관찰 후보";
  if (riskScore >= 75) return "고위험";
  if (attractivenessScore < 45) return "매력 낮음";
  return "중립";
};

const joinKoreanList = (items: string[]) => {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")}과 ${items[items.length - 1]}`;
};

const buildPositiveSignals = (metrics: StockMetrics) => {
  const signals: string[] = [];

  if (isNumber(metrics.roe) && metrics.roe >= 0.15) {
    signals.push("ROE가 높아 자본 효율성이 좋습니다.");
  }
  if (isNumber(metrics.operatingMargin) && metrics.operatingMargin >= 0.2) {
    signals.push("영업이익률이 높아 수익성이 우수합니다.");
  }
  if (isNumber(metrics.revenueGrowthYoY) && metrics.revenueGrowthYoY >= 0.1) {
    signals.push("매출이 두 자릿수 성장하고 있습니다.");
  }
  if (isNumber(metrics.freeCashFlow) && metrics.freeCashFlow > 0) {
    signals.push("잉여현금흐름이 플러스입니다.");
  }
  if (isNumber(metrics.debtToEquity) && metrics.debtToEquity <= 1) {
    signals.push("부채 부담이 과도하지 않습니다.");
  }

  return signals.length > 0 ? signals : ["확인 가능한 강한 긍정 신호가 제한적입니다."];
};

const buildRiskSignals = (metrics: StockMetrics, businessRisks: string[]) => {
  const signals: string[] = [];

  const valuationPer = getValuationPer(metrics);
  const valuationPerLabel = getValuationPerLabel(metrics);

  if (isNumber(valuationPer) && valuationPer > 30) {
    signals.push(`${valuationPerLabel}이 높아 밸류에이션 부담이 있습니다.`);
  }
  if (isNumber(metrics.psr) && metrics.psr > 7) {
    signals.push("PSR이 높아 매출 대비 가격 부담이 있습니다.");
  }
  if (isNumber(metrics.fcfYield) && metrics.fcfYield < 0.02) {
    signals.push("FCF Yield가 낮아 현금흐름 기준 매력은 제한적입니다.");
  }
  if (isNumber(metrics.freeCashFlow) && metrics.freeCashFlow < 0) {
    signals.push("FCF가 음수입니다.");
  }
  if (isNumber(metrics.debtToEquity) && metrics.debtToEquity > 2) {
    signals.push("부채비율이 높습니다.");
  }
  if (isNumber(metrics.interestCoverage) && metrics.interestCoverage < 2) {
    signals.push("이자 지급 부담이 큽니다.");
  }
  if (isNumber(metrics.revenueGrowthYoY) && metrics.revenueGrowthYoY < 0) {
    signals.push("매출이 감소하고 있습니다.");
  }

  signals.push(...businessRisks);

  return signals.length > 0 ? signals : ["뚜렷한 주요 위험 신호는 제한적입니다."];
};

const buildExplanation = (
  rating: Rating,
  qualityScore: number,
  growthScore: number,
  valuationScore: number,
  cashflowScore: number,
  financialSafetyScore: number
) => {
  const strengths: string[] = [];
  const concerns: string[] = [];

  if (qualityScore >= 70) strengths.push("수익성");
  if (growthScore >= 70) strengths.push("성장성");
  if (cashflowScore >= 70) strengths.push("현금흐름");
  if (financialSafetyScore >= 70) strengths.push("재무 안정성");
  if (valuationScore >= 70) strengths.push("밸류에이션");

  if (valuationScore < 55) concerns.push("밸류에이션 부담");
  if (growthScore < 55) concerns.push("성장 둔화 가능성");
  if (cashflowScore < 55) concerns.push("현금흐름 리스크");
  if (financialSafetyScore < 55) concerns.push("재무 안정성 리스크");

  if (strengths.length > 0 && concerns.length > 0) {
    return `${joinKoreanList(strengths)}은 양호하지만 ${joinKoreanList(concerns)} 항목을 확인해야 합니다.`;
  }

  if (strengths.length > 0) {
    return `${joinKoreanList(strengths)}이 주요 강점으로 나타나며 현재 판정은 ${rating}입니다.`;
  }

  if (concerns.length > 0) {
    return `${joinKoreanList(concerns)}가 두드러져 보수적인 관찰이 필요합니다.`;
  }

  return `핵심 지표가 혼재되어 현재 판정은 ${rating}입니다.`;
};

const buildAttractivenessBreakdown = (
  metrics: StockMetrics,
  qualityScore: number,
  growthScore: number,
  valuationScore: number,
  cashflowScore: number,
  financialSafetyScore: number,
  attractivenessScore: number,
  peerValuationAdjustment: PeerValuationAdjustment | null
): ScoreBreakdown["attractiveness"] => {
  const valuationPer = getValuationPer(metrics);
  const valuationPerLabel = getValuationPerLabel(metrics);
  const items: ScoreBreakdownItem[] = [
    {
      label: "수익성",
      value: `${qualityScore}점`,
      impact: roundImpact(qualityScore * 0.3),
      maxImpact: 30,
      tone: getComponentTone(qualityScore),
      description: "ROE와 영업이익률이 매력도 점수의 30%를 차지합니다."
    },
    {
      label: "성장성",
      value: `${growthScore}점`,
      impact: roundImpact(growthScore * 0.25),
      maxImpact: 25,
      tone: getComponentTone(growthScore),
      description: "매출 성장률 YoY와 EPS 성장률 YoY를 함께 봅니다."
    },
    {
      label: "밸류에이션",
      value: `${valuationScore}점`,
      impact: roundImpact(valuationScore * 0.25),
      maxImpact: 25,
      tone: getComponentTone(valuationScore),
      description: "PER 보완값, PSR, FCF Yield와 동종업계 보정을 반영합니다."
    },
    {
      label: "현금흐름",
      value: `${cashflowScore}점`,
      impact: roundImpact(cashflowScore * 0.1),
      maxImpact: 10,
      tone: getComponentTone(cashflowScore),
      description: "영업현금흐름과 FCF가 플러스인지 확인합니다."
    },
    {
      label: "재무 안정성",
      value: `${financialSafetyScore}점`,
      impact: roundImpact(financialSafetyScore * 0.1),
      maxImpact: 10,
      tone: getComponentTone(financialSafetyScore),
      description: "부채비율과 이자보상배율이 안정적인지 반영합니다."
    }
  ];

  const metricImpacts: ScoreBreakdownItem[] = [
    {
      label: "ROE",
      value: formatPercent(metrics.roe),
      impact: roundImpact((scoreRoe(metrics.roe) - 50) * 0.5 * 0.3),
      tone: getImpactTone(roundImpact((scoreRoe(metrics.roe) - 50) * 0.5 * 0.3)),
      description: "자본 대비 이익 효율이 높을수록 수익성 점수에 유리합니다."
    },
    {
      label: "영업이익률",
      value: formatPercent(metrics.operatingMargin),
      impact: roundImpact((scoreOperatingMargin(metrics.operatingMargin) - 50) * 0.5 * 0.3),
      tone: getImpactTone(roundImpact((scoreOperatingMargin(metrics.operatingMargin) - 50) * 0.5 * 0.3)),
      description: "매출에서 영업이익으로 남는 비율이 높을수록 좋게 봅니다."
    },
    {
      label: "매출 성장률 YoY",
      value: formatPercent(metrics.revenueGrowthYoY),
      impact: roundImpact((scoreGrowthRate(metrics.revenueGrowthYoY) - 50) * 0.6 * 0.25),
      tone: getImpactTone(roundImpact((scoreGrowthRate(metrics.revenueGrowthYoY) - 50) * 0.6 * 0.25)),
      description: "매출이 전년 대비 얼마나 늘었는지로 성장성의 핵심을 봅니다."
    },
    {
      label: "EPS 성장률 YoY",
      value: formatPercent(metrics.epsGrowthYoY),
      impact: roundImpact((scoreGrowthRate(metrics.epsGrowthYoY) - 50) * 0.4 * 0.25),
      tone: getImpactTone(roundImpact((scoreGrowthRate(metrics.epsGrowthYoY) - 50) * 0.4 * 0.25)),
      description: "주당순이익 증가 속도가 성장성 점수에 보조로 반영됩니다."
    },
    {
      label: valuationPerLabel,
      value: formatMultiple(valuationPer),
      impact: roundImpact((scorePer(valuationPer) - 50) * 0.4 * 0.25),
      tone: getImpactTone(roundImpact((scorePer(valuationPer) - 50) * 0.4 * 0.25)),
      description: "낮을수록 이익 대비 가격 부담이 낮아 밸류에이션에 유리합니다."
    },
    {
      label: "PSR",
      value: formatMultiple(metrics.psr),
      impact: roundImpact((scorePsr(metrics.psr) - 50) * 0.3 * 0.25),
      tone: getImpactTone(roundImpact((scorePsr(metrics.psr) - 50) * 0.3 * 0.25)),
      description: "매출 대비 가격 부담을 보며, 너무 높으면 감점 요인이 됩니다."
    },
    {
      label: "FCF Yield",
      value: formatPercent(metrics.fcfYield),
      impact: roundImpact((scoreFcfYield(metrics.fcfYield) - 50) * 0.3 * 0.25),
      tone: getImpactTone(roundImpact((scoreFcfYield(metrics.fcfYield) - 50) * 0.3 * 0.25)),
      description: "가격 대비 잉여현금흐름 매력을 보여주는 지표입니다."
    },
    {
      label: "OCF/FCF",
      value:
        isNumber(metrics.operatingCashFlow) && isNumber(metrics.freeCashFlow)
          ? metrics.operatingCashFlow > 0 && metrics.freeCashFlow > 0
            ? "둘 다 플러스"
            : metrics.operatingCashFlow > 0
              ? "FCF 약함"
              : "현금흐름 취약"
          : "데이터 없음",
      impact: roundImpact((scoreCashflow(metrics) - 50) * 0.1),
      tone: getImpactTone(roundImpact((scoreCashflow(metrics) - 50) * 0.1)),
      description: "영업활동에서 현금이 들어오고 FCF까지 남는지 확인합니다."
    },
    {
      label: "부채비율",
      value: formatMultiple(metrics.debtToEquity),
      impact: roundImpact((scoreDebtToEquity(metrics.debtToEquity) - 50) * 0.5 * 0.1),
      tone: getImpactTone(roundImpact((scoreDebtToEquity(metrics.debtToEquity) - 50) * 0.5 * 0.1)),
      description: "낮을수록 재무 안정성 점수에 유리합니다."
    },
    {
      label: "이자보상배율",
      value: formatMultiple(metrics.interestCoverage),
      impact: roundImpact((scoreInterestCoverage(metrics.interestCoverage) - 50) * 0.5 * 0.1),
      tone: getImpactTone(roundImpact((scoreInterestCoverage(metrics.interestCoverage) - 50) * 0.5 * 0.1)),
      description: "영업이익으로 이자비용을 얼마나 감당하는지 봅니다."
    }
  ];

  if (peerValuationAdjustment) {
    const peerImpact = roundImpact(peerValuationAdjustment.delta * 0.25);
    metricImpacts.push({
      label: "동종업계 보정",
      value: `${peerValuationAdjustment.delta > 0 ? "+" : ""}${peerValuationAdjustment.delta}점`,
      impact: peerImpact,
      tone: getImpactTone(peerImpact),
      description: "비교군 중앙값 대비 가격 부담과 현금흐름 차이를 밸류에이션에 제한적으로 반영합니다."
    });
  }

  return {
    finalScore: attractivenessScore,
    items,
    metricImpacts: metricImpacts.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)).slice(0, 8)
  };
};

export const calculateStockScore = ({
  metrics,
  businessRisks = [],
  peerBenchmark = null
}: ScoringInput): ScoringResult => {
  const qualityScore = clampScore(scoreRoe(metrics.roe) * 0.5 + scoreOperatingMargin(metrics.operatingMargin) * 0.5);
  const growthScore = clampScore(scoreGrowthRate(metrics.revenueGrowthYoY) * 0.6 + scoreGrowthRate(metrics.epsGrowthYoY) * 0.4);
  const valuationPer = getValuationPer(metrics);
  const baseValuationScore = clampScore(scorePer(valuationPer) * 0.4 + scorePsr(metrics.psr) * 0.3 + scoreFcfYield(metrics.fcfYield) * 0.3);
  const peerValuationAdjustment = buildPeerValuationAdjustment(metrics, baseValuationScore, peerBenchmark);
  const valuationScore = peerValuationAdjustment?.adjustedValuationScore ?? baseValuationScore;
  const cashflowScore = clampScore(scoreCashflow(metrics));
  const financialSafetyScore = clampScore(
    scoreDebtToEquity(metrics.debtToEquity) * 0.5 + scoreInterestCoverage(metrics.interestCoverage) * 0.5
  );

  const attractivenessScore = clampScore(
    qualityScore * 0.3 +
      growthScore * 0.25 +
      valuationScore * 0.25 +
      cashflowScore * 0.1 +
      financialSafetyScore * 0.1
  );

  let riskScore = 50;
  const riskItems: ScoreBreakdownItem[] = [];
  const addRiskAdjustment = (label: string, value: string, impact: number, description: string) => {
    riskScore += impact;
    riskItems.push({
      label,
      value,
      impact,
      tone: getRiskImpactTone(impact),
      description
    });
  };

  if (valuationScore < 40) {
    addRiskAdjustment("밸류에이션 취약", `${valuationScore}점`, 20, "가격 부담이 큰 구간이면 위험도를 크게 올립니다.");
  }
  if (growthScore < 40) {
    addRiskAdjustment("성장성 둔화", `${growthScore}점`, 15, "성장 지표가 약하면 향후 실적 기대를 보수적으로 봅니다.");
  }
  if (cashflowScore < 40) {
    addRiskAdjustment("현금흐름 취약", `${cashflowScore}점`, 20, "현금흐름 점수가 낮으면 재무 여력 리스크를 올립니다.");
  }
  if (financialSafetyScore < 50) {
    addRiskAdjustment("재무 안정성 약함", `${financialSafetyScore}점`, 20, "부채와 이자 부담이 크면 위험도에 불리하게 반영합니다.");
  }
  if (isNumber(valuationPer) && valuationPer > 40) {
    addRiskAdjustment(
      `${getValuationPerLabel(metrics)} 부담`,
      formatMultiple(valuationPer),
      10,
      "40배를 넘는 이익 배수는 밸류에이션 위험 신호로 봅니다."
    );
  }
  if (isNumber(metrics.psr) && metrics.psr > 10) {
    addRiskAdjustment("PSR 부담", formatMultiple(metrics.psr), 10, "매출 대비 가격이 높으면 기대치 부담이 커집니다.");
  }
  if (isNumber(metrics.freeCashFlow) && metrics.freeCashFlow < 0) {
    addRiskAdjustment("FCF 음수", "음수", 15, "잉여현금흐름이 마이너스면 현금흐름 위험도를 올립니다.");
  }
  if (isNumber(metrics.debtToEquity) && metrics.debtToEquity > 2) {
    addRiskAdjustment("부채비율 높음", formatMultiple(metrics.debtToEquity), 15, "2배를 넘는 부채비율은 재무 부담으로 봅니다.");
  }
  if (peerValuationAdjustment && peerValuationAdjustment.delta <= -8) {
    addRiskAdjustment("동종업계 대비 비쌈", `${peerValuationAdjustment.delta}점 보정`, 5, "비교군보다 가격 부담이 크면 위험도를 소폭 올립니다.");
  }
  if (peerValuationAdjustment && peerValuationAdjustment.delta >= 8) {
    addRiskAdjustment("동종업계 대비 여유", `+${peerValuationAdjustment.delta}점 보정`, -5, "비교군보다 가격 부담이 낮으면 위험도를 소폭 낮춥니다.");
  }
  const businessRiskImpact = Math.min(businessRisks.length * 3, 15);
  if (businessRiskImpact > 0) {
    addRiskAdjustment("사업 리스크", `${businessRisks.length}건`, businessRiskImpact, "사업 리스크 목록은 건수에 따라 최대 15점까지 반영합니다.");
  }
  if (qualityScore > 80) {
    addRiskAdjustment("수익성 우수", `${qualityScore}점`, -10, "수익성이 강하면 위험도를 낮추는 완충 요인으로 봅니다.");
  }
  if (financialSafetyScore > 80) {
    addRiskAdjustment("재무 안정성 우수", `${financialSafetyScore}점`, -10, "부채와 이자 부담이 낮으면 위험도를 낮춥니다.");
  }
  if (cashflowScore > 80) {
    addRiskAdjustment("현금흐름 우수", `${cashflowScore}점`, -10, "OCF와 FCF가 양호하면 위험도를 낮춥니다.");
  }
  riskScore = clampScore(riskScore);
  const scoreBreakdown: ScoreBreakdown = {
    attractiveness: buildAttractivenessBreakdown(
      metrics,
      qualityScore,
      growthScore,
      valuationScore,
      cashflowScore,
      financialSafetyScore,
      attractivenessScore,
      peerValuationAdjustment
    ),
    risk: {
      baseScore: 50,
      finalScore: riskScore,
      items:
        riskItems.length > 0
          ? riskItems
          : [
              {
                label: "큰 위험 조정 없음",
                value: "중립",
                impact: 0,
                tone: "neutral",
                description: "기본 위험도 50에서 크게 움직일 조건이 제한적입니다."
              }
            ]
    }
  };

  const rating = getRating(attractivenessScore, riskScore);
  const positiveSignals = buildPositiveSignals(metrics);
  const riskSignals = buildRiskSignals(metrics, businessRisks);

  if (peerValuationAdjustment && peerValuationAdjustment.delta >= 4) {
    positiveSignals.push(peerValuationAdjustment.summary);
  }
  if (peerValuationAdjustment && peerValuationAdjustment.delta <= -4) {
    riskSignals.push(peerValuationAdjustment.summary);
  }

  const explanation = buildExplanation(
    rating,
    qualityScore,
    growthScore,
    valuationScore,
    cashflowScore,
    financialSafetyScore
  );

  return {
    attractivenessScore,
    riskScore,
    qualityScore,
    growthScore,
    valuationScore,
    cashflowScore,
    financialSafetyScore,
    scoreBreakdown,
    peerValuationAdjustment: peerValuationAdjustment ?? undefined,
    rating,
    positiveSignals,
    riskSignals,
    explanation:
      peerValuationAdjustment && Math.abs(peerValuationAdjustment.delta) >= 4
        ? `${explanation} ${peerValuationAdjustment.summary}`
        : explanation
  };
};
