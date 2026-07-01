import type { HistoricalPricePoint, Rating } from "@/types/stock";

export interface ScoreBacktestInput {
  ticker: string;
  companyName: string;
  attractivenessScore: number;
  riskScore: number;
  rating: Rating;
  priceHistory?: HistoricalPricePoint[];
}

export interface ScoreBacktestSample {
  ticker: string;
  companyName: string;
  attractivenessScore: number;
  riskScore: number;
  rating: Rating;
  returnPercent: number;
  maxDrawdownPercent: number;
  observedPeriods: number;
  scoreBand: ScoreBandId;
  scoreRank: number;
  returnRank: number;
}

export type ScoreBandId = "80-100" | "60-79" | "40-59" | "0-39";

export interface ScoreBandSummary {
  id: ScoreBandId;
  label: string;
  count: number;
  averageScore: number | null;
  averageReturnPercent: number | null;
  averageMaxDrawdownPercent: number | null;
  winRatePercent: number | null;
}

export interface ScoreBacktestResult {
  samples: ScoreBacktestSample[];
  currentSample: ScoreBacktestSample | null;
  bandSummaries: ScoreBandSummary[];
  scoreReturnCorrelation: number | null;
  periodLabel: string;
  dataCoverage: {
    usableSamples: number;
    totalSamples: number;
  };
  limitations: string[];
}

const scoreBands: Array<{ id: ScoreBandId; label: string; min: number; max: number }> = [
  { id: "80-100", label: "80~100점", min: 80, max: 100 },
  { id: "60-79", label: "60~79점", min: 60, max: 79 },
  { id: "40-59", label: "40~59점", min: 40, max: 59 },
  { id: "0-39", label: "0~39점", min: 0, max: 39 }
];

const isFiniteNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

const normalizeTicker = (ticker: string) =>
  ticker
    .trim()
    .toUpperCase()
    .replace(/\.KS$/, "")
    .replace(/\.KQ$/, "");

function getScoreBand(score: number): ScoreBandId {
  if (score >= 80) return "80-100";
  if (score >= 60) return "60-79";
  if (score >= 40) return "40-59";
  return "0-39";
}

function normalizePriceHistory(priceHistory: HistoricalPricePoint[] | undefined) {
  return (priceHistory ?? [])
    .filter((point) => typeof point.date === "string" && isFiniteNumber(point.value) && point.value > 0)
    .sort((left, right) => left.date.localeCompare(right.date));
}

function calculateMaxDrawdown(points: HistoricalPricePoint[]) {
  let peak = points[0]?.value ?? 0;
  let maxDrawdown = 0;

  points.forEach((point) => {
    if (point.value > peak) {
      peak = point.value;
    }

    if (peak > 0) {
      const drawdown = point.value / peak - 1;
      maxDrawdown = Math.min(maxDrawdown, drawdown);
    }
  });

  return maxDrawdown;
}

function calculatePerformance(priceHistory: HistoricalPricePoint[] | undefined, targetPeriods: number) {
  const points = normalizePriceHistory(priceHistory);

  if (points.length < 2) {
    return null;
  }

  const observedPeriods = Math.min(targetPeriods, points.length - 1);
  const windowPoints = points.slice(-(observedPeriods + 1));
  const start = windowPoints[0];
  const end = windowPoints[windowPoints.length - 1];

  if (!start || !end || start.value <= 0) {
    return null;
  }

  return {
    returnPercent: end.value / start.value - 1,
    maxDrawdownPercent: calculateMaxDrawdown(windowPoints),
    observedPeriods
  };
}

function average(values: number[]) {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function calculateCorrelation(leftValues: number[], rightValues: number[]) {
  if (leftValues.length !== rightValues.length || leftValues.length < 3) {
    return null;
  }

  const leftAverage = average(leftValues);
  const rightAverage = average(rightValues);

  if (leftAverage === null || rightAverage === null) {
    return null;
  }

  let covariance = 0;
  let leftVariance = 0;
  let rightVariance = 0;

  leftValues.forEach((left, index) => {
    const leftDiff = left - leftAverage;
    const rightDiff = rightValues[index] - rightAverage;
    covariance += leftDiff * rightDiff;
    leftVariance += leftDiff * leftDiff;
    rightVariance += rightDiff * rightDiff;
  });

  if (leftVariance === 0 || rightVariance === 0) return null;
  return covariance / Math.sqrt(leftVariance * rightVariance);
}

export function buildScoreBacktest(
  inputs: ScoreBacktestInput[],
  currentTicker: string,
  targetPeriods = 12
): ScoreBacktestResult {
  const rankedByScore = [...inputs].sort((left, right) => right.attractivenessScore - left.attractivenessScore);
  const scoreRankMap = new Map(rankedByScore.map((item, index) => [normalizeTicker(item.ticker), index + 1]));
  const samplesWithoutReturnRank = inputs
    .map((input): Omit<ScoreBacktestSample, "returnRank"> | null => {
      const performance = calculatePerformance(input.priceHistory, targetPeriods);

      if (!performance) return null;

      return {
        ticker: input.ticker,
        companyName: input.companyName,
        attractivenessScore: input.attractivenessScore,
        riskScore: input.riskScore,
        rating: input.rating,
        returnPercent: performance.returnPercent,
        maxDrawdownPercent: performance.maxDrawdownPercent,
        observedPeriods: performance.observedPeriods,
        scoreBand: getScoreBand(input.attractivenessScore),
        scoreRank: scoreRankMap.get(normalizeTicker(input.ticker)) ?? inputs.length
      };
    })
    .filter((item): item is Omit<ScoreBacktestSample, "returnRank"> => item !== null);
  const returnRankMap = new Map(
    [...samplesWithoutReturnRank]
      .sort((left, right) => right.returnPercent - left.returnPercent)
      .map((item, index) => [normalizeTicker(item.ticker), index + 1])
  );
  const samples = samplesWithoutReturnRank
    .map((item) => ({
      ...item,
      returnRank: returnRankMap.get(normalizeTicker(item.ticker)) ?? samplesWithoutReturnRank.length
    }))
    .sort((left, right) => right.attractivenessScore - left.attractivenessScore);
  const bandSummaries = scoreBands.map((band): ScoreBandSummary => {
    const bandSamples = samples.filter((sample) => sample.scoreBand === band.id);
    const wins = bandSamples.filter((sample) => sample.returnPercent > 0).length;

    return {
      id: band.id,
      label: band.label,
      count: bandSamples.length,
      averageScore: average(bandSamples.map((sample) => sample.attractivenessScore)),
      averageReturnPercent: average(bandSamples.map((sample) => sample.returnPercent)),
      averageMaxDrawdownPercent: average(bandSamples.map((sample) => sample.maxDrawdownPercent)),
      winRatePercent: bandSamples.length > 0 ? wins / bandSamples.length : null
    };
  });
  const scoreReturnCorrelation = calculateCorrelation(
    samples.map((sample) => sample.attractivenessScore),
    samples.map((sample) => sample.returnPercent)
  );
  const minObservedPeriods = samples.length > 0 ? Math.min(...samples.map((sample) => sample.observedPeriods)) : 0;
  const limitations = [
    "현재 산식으로 현재 비교군을 채점한 뒤 최근 가격 성과를 비교하는 간이 검증입니다.",
    "과거 시점의 재무제표와 당시 점수를 재계산하는 완전한 백테스트는 아닙니다."
  ];

  if (samples.length < 3) {
    limitations.push("가격 히스토리가 충분한 비교 대상이 3개 미만이면 점수와 성과의 관계 해석은 제한적입니다.");
  }
  if (minObservedPeriods > 0 && minObservedPeriods < targetPeriods) {
    limitations.push(`일부 종목은 ${targetPeriods}개월보다 짧은 ${minObservedPeriods}개 가격 구간만 사용했습니다.`);
  }

  return {
    samples,
    currentSample: samples.find((sample) => normalizeTicker(sample.ticker) === normalizeTicker(currentTicker)) ?? null,
    bandSummaries,
    scoreReturnCorrelation,
    periodLabel: minObservedPeriods > 0 ? `최근 ${Math.min(targetPeriods, minObservedPeriods)}개 가격 구간` : `최근 ${targetPeriods}개월`,
    dataCoverage: {
      usableSamples: samples.length,
      totalSamples: inputs.length
    },
    limitations
  };
}
