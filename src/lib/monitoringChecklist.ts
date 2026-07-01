import { compactNumber, percent, ratio } from "@/lib/format";
import type { ScoringResult, StockData } from "@/types/stock";

export type MonitoringPriority = "높음" | "중간" | "낮음";
export type MonitoringTone = "risk" | "watch" | "stable";

export interface MonitoringItem {
  label: string;
  category: string;
  priority: MonitoringPriority;
  tone: MonitoringTone;
  current: string;
  condition: string;
  reason: string;
  nextCheck: string;
  order: number;
}

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const monitoringPriorityRank: Record<MonitoringPriority, number> = {
  높음: 0,
  중간: 1,
  낮음: 2
};

const signedNumber = (value: number) => `${value > 0 ? "+" : ""}${value}`;

const scoreText = (value: number) => `${value}점`;

function formatQualityCandidateCondition(attractivenessGap: number, riskGap: number) {
  const requirements: string[] = [];

  if (attractivenessGap > 0) {
    requirements.push(`매력도 ${attractivenessGap}점 상승`);
  }
  if (riskGap > 0) {
    requirements.push(`위험도 ${riskGap}점 하락`);
  }

  return requirements.length > 0
    ? `우량 후보까지 ${requirements.join(", ")}이 필요합니다.`
    : "우량 후보 조건을 충족하는지 판정 카드에서 다시 확인하세요.";
}

function buildRatingItem(scoring: ScoringResult): MonitoringItem {
  const attractivenessToQuality = Math.max(0, 75 - scoring.attractivenessScore);
  const riskToQuality = Math.max(0, scoring.riskScore - 45);
  const highRiskGap = Math.max(0, 75 - scoring.riskScore);
  const lowAttractivenessGap = Math.max(0, scoring.attractivenessScore - 45);
  const isRiskClose = scoring.riskScore >= 70 || scoring.attractivenessScore < 50;
  const isBoundaryClose =
    scoring.attractivenessScore < 80 ||
    scoring.riskScore > 40 ||
    attractivenessToQuality <= 8 ||
    riskToQuality <= 8 ||
    highRiskGap <= 8 ||
    lowAttractivenessGap <= 8;
  const priority: MonitoringPriority = isRiskClose ? "높음" : isBoundaryClose ? "중간" : "낮음";
  const tone: MonitoringTone = priority === "높음" ? "risk" : priority === "중간" ? "watch" : "stable";
  const condition =
    scoring.rating === "우량 후보"
      ? "매력도 75점 아래 또는 위험도 45점 초과로 바뀌면 우량 후보 조건을 다시 확인하세요."
      : formatQualityCandidateCondition(attractivenessToQuality, riskToQuality);

  return {
    label: "판정 경계",
    category: "종합",
    priority,
    tone,
    current: `매력도 ${scoreText(scoring.attractivenessScore)} / 위험도 ${scoreText(scoring.riskScore)}`,
    condition,
    reason: "현재 판정이 어느 점수 구간에 있는지 알면 작은 지표 변화에도 판정이 흔들릴 수 있는지 판단할 수 있습니다.",
    nextCheck: "점수 카드가 바뀐 뒤",
    order: 0
  };
}

export function buildMonitoringChecklist(stock: StockData, scoring: ScoringResult): MonitoringItem[] {
  const { metrics, currency } = stock;
  const items: MonitoringItem[] = [buildRatingItem(scoring)];

  if (isNumber(metrics.revenueGrowthYoY)) {
    const priority: MonitoringPriority =
      metrics.revenueGrowthYoY < 0 ? "높음" : metrics.revenueGrowthYoY < 0.1 ? "중간" : "낮음";
    items.push({
      label: "매출 성장률 YoY",
      category: "성장성",
      priority,
      tone: priority === "높음" ? "risk" : priority === "중간" ? "watch" : "stable",
      current: percent(metrics.revenueGrowthYoY),
      condition:
        metrics.revenueGrowthYoY >= 0.1
          ? "10% 아래로 둔화되면 성장성 점수 하락 가능성을 확인하세요."
          : metrics.revenueGrowthYoY >= 0
            ? "0% 아래로 내려가면 매출 감소 신호로 보수적으로 해석하세요."
            : "0% 이상 회복되는지 확인하세요.",
      reason: "성장주는 매출 둔화가 밸류에이션 부담으로 바로 이어질 수 있습니다.",
      nextCheck: "분기 실적 발표 후",
      order: 1
    });
  }

  if (isNumber(metrics.operatingMargin)) {
    const priority: MonitoringPriority = metrics.operatingMargin < 0.03 ? "높음" : metrics.operatingMargin < 0.2 ? "중간" : "낮음";
    items.push({
      label: "영업이익률",
      category: "수익성",
      priority,
      tone: priority === "높음" ? "risk" : priority === "중간" ? "watch" : "stable",
      current: percent(metrics.operatingMargin),
      condition:
        metrics.operatingMargin >= 0.2
          ? "20% 아래로 내려가면 가격 경쟁력이나 비용 부담을 확인하세요."
          : metrics.operatingMargin >= 0.03
            ? "3% 미만으로 낮아지면 본업 수익성 약화 신호입니다."
            : "3% 이상 회복되는지 확인하세요.",
      reason: "매출이 늘어도 이익률이 빠지면 실제 이익 성장으로 연결되지 않을 수 있습니다.",
      nextCheck: "실적 발표와 가이던스 확인 시",
      order: 2
    });
  }

  if (isNumber(metrics.per) || isNumber(metrics.forwardPer)) {
    const trailingPer = metrics.per;
    const forwardPer = metrics.forwardPer ?? null;
    const hasExpensiveTrailing = isNumber(trailingPer) && trailingPer > 30;
    const hasExpensiveForward = isNumber(forwardPer) && forwardPer > 40;
    const priority: MonitoringPriority =
      scoring.valuationScore < 45 || hasExpensiveTrailing || hasExpensiveForward
        ? "높음"
        : scoring.valuationScore < 65
          ? "중간"
          : "낮음";
    items.push({
      label: "PER 부담",
      category: "밸류에이션",
      priority,
      tone: priority === "높음" ? "risk" : priority === "중간" ? "watch" : "stable",
      current: `Trailing ${ratio(trailingPer)}${isNumber(forwardPer) ? ` / Forward ${ratio(forwardPer)}` : ""}`,
      condition: "Forward PER가 40배를 넘거나, 실적 전망 하향으로 Trailing PER와의 차이가 줄어드는지 보세요.",
      reason: "예상 이익이 실제로 따라오지 못하면 현재 가격 부담이 더 크게 보일 수 있습니다.",
      nextCheck: "애널리스트 전망 또는 EPS 변화 시",
      order: 3
    });
  }

  if (isNumber(metrics.psr)) {
    const priority: MonitoringPriority = metrics.psr > 7 ? "높음" : metrics.psr > 3 ? "중간" : "낮음";
    items.push({
      label: "PSR",
      category: "가격 부담",
      priority,
      tone: priority === "높음" ? "risk" : priority === "중간" ? "watch" : "stable",
      current: ratio(metrics.psr),
      condition:
        metrics.psr > 7
          ? "7배 초과 상태에서 매출 성장률이 둔화되면 가격 부담을 다시 보세요."
          : "3배를 넘어서면 매출 성장과 이익률 개선이 같이 따라오는지 확인하세요.",
      reason: "PSR은 매출 대비 가격이라 이익이 아직 충분히 반영되지 않는 성장주 확인에 유용합니다.",
      nextCheck: "매출 성장률 변화 시",
      order: 4
    });
  }

  if (isNumber(metrics.freeCashFlow) || isNumber(metrics.fcfYield)) {
    const hasNegativeFcf = isNumber(metrics.freeCashFlow) && metrics.freeCashFlow <= 0;
    const hasLowYield = isNumber(metrics.fcfYield) && metrics.fcfYield < 0.02;
    const priority: MonitoringPriority =
      hasNegativeFcf || hasLowYield ? "높음" : isNumber(metrics.fcfYield) && metrics.fcfYield < 0.04 ? "중간" : "낮음";
    items.push({
      label: "FCF와 FCF Yield",
      category: "현금흐름",
      priority,
      tone: priority === "높음" ? "risk" : priority === "중간" ? "watch" : "stable",
      current: `FCF ${compactNumber(metrics.freeCashFlow, currency)} / Yield ${percent(metrics.fcfYield)}`,
      condition: "FCF가 0 이하로 바뀌거나 FCF Yield가 2% 아래에 머무르면 현금흐름 리스크를 확인하세요.",
      reason: "회계상 이익보다 실제 현금 창출력이 약하면 배당, 자사주, 재투자 여력이 줄어듭니다.",
      nextCheck: "현금흐름표 업데이트 후",
      order: 5
    });
  }

  if (isNumber(metrics.debtToEquity) || isNumber(metrics.interestCoverage)) {
    const debtRisk = isNumber(metrics.debtToEquity) && metrics.debtToEquity > 2;
    const interestRisk = isNumber(metrics.interestCoverage) && metrics.interestCoverage < 2;
    const priority: MonitoringPriority =
      debtRisk || interestRisk
        ? "높음"
        : (isNumber(metrics.debtToEquity) && metrics.debtToEquity > 1) ||
            (isNumber(metrics.interestCoverage) && metrics.interestCoverage < 8)
          ? "중간"
          : "낮음";
    items.push({
      label: "부채와 이자 부담",
      category: "안정성",
      priority,
      tone: priority === "높음" ? "risk" : priority === "중간" ? "watch" : "stable",
      current: `부채비율 ${ratio(metrics.debtToEquity)} / 이자보상 ${ratio(metrics.interestCoverage)}`,
      condition: "부채비율이 2배를 넘거나 이자보상배율이 2배 미만이면 재무 안정성을 다시 보세요.",
      reason: "금리나 업황이 나빠질 때 부채와 이자 부담은 위험도 점수를 빠르게 높일 수 있습니다.",
      nextCheck: "부채 또는 이자비용 증가 시",
      order: 6
    });
  }

  if (scoring.peerValuationAdjustment?.applied) {
    const { delta, peerCount } = scoring.peerValuationAdjustment;
    const priority: MonitoringPriority = delta <= -8 ? "높음" : delta < 0 ? "중간" : "낮음";
    items.push({
      label: "동종업계 상대평가",
      category: "비교군",
      priority,
      tone: priority === "높음" ? "risk" : priority === "중간" ? "watch" : "stable",
      current: `${signedNumber(delta)}점 보정 / 비교군 ${peerCount}개`,
      condition: "보정이 -8점 이하로 악화되면 같은 업종 대비 비싼 구간인지 다시 확인하세요.",
      reason: "절대 지표가 좋아 보여도 같은 업종의 성장성과 가격 부담을 같이 봐야 해석이 안정됩니다.",
      nextCheck: "비교군 실적 발표 후",
      order: 7
    });
  }

  return items
    .sort((left, right) => monitoringPriorityRank[left.priority] - monitoringPriorityRank[right.priority] || left.order - right.order)
    .slice(0, 6);
}
