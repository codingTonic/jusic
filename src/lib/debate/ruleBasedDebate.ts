import { compactNumber, percent, ratio } from "@/lib/format";
import { buildMonitoringChecklist } from "@/lib/monitoringChecklist";
import type { PeerComparisonResult } from "@/lib/stockService";
import type { DebateAnalysis, DebateArgument, DebateArgumentStrength } from "@/types/debate";
import type { ScoringResult, StockData } from "@/types/stock";

const DISCLAIMER =
  "이 분석은 재무 데이터와 규칙 기반 점수 결과를 설명하는 정보 제공용 자료이며, 특정 종목의 매수·매도·보유를 권유하지 않습니다.";

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

const metricCount = (stock: StockData) =>
  Object.values(stock.metrics).filter((value) => value === null || value === undefined || !Number.isFinite(Number(value))).length;

const strengthFromScore = (score: number, high = 70, medium = 50): DebateArgumentStrength =>
  score >= high ? "high" : score >= medium ? "medium" : "low";

const riskStrengthFromScore = (score: number, high = 70, medium = 55): DebateArgumentStrength =>
  score >= high ? "high" : score >= medium ? "medium" : "low";

function uniqueByPoint(items: DebateArgument[]) {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = item.point.trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function ensureArgumentCount(items: DebateArgument[], fallbackItems: DebateArgument[]) {
  return uniqueByPoint([...items, ...fallbackItems]).slice(0, 5);
}

function buildBearArguments(stock: StockData, scoring: ScoringResult): DebateArgument[] {
  const { metrics } = stock;
  const items: DebateArgument[] = [];

  if (scoring.valuationScore < 55 || (isNumber(metrics.per) && metrics.per > 30) || (isNumber(metrics.psr) && metrics.psr > 7)) {
    items.push({
      point: "밸류에이션 부담을 먼저 확인해야 합니다.",
      evidence: `밸류에이션 점수 ${scoring.valuationScore}점, Trailing PER ${ratio(metrics.per)}, PSR ${ratio(metrics.psr)}입니다.`,
      relatedMetric: "PER / PSR / 밸류에이션 점수",
      strength: scoring.valuationScore < 40 || (isNumber(metrics.psr) && metrics.psr > 10) ? "high" : "medium"
    });
  }

  if (scoring.riskScore >= 60) {
    items.push({
      point: "위험도 점수가 높아 안전마진을 보수적으로 봐야 합니다.",
      evidence: `위험도 ${scoring.riskScore}점, 위험 신호 ${scoring.riskSignals.length}건입니다.`,
      relatedMetric: "위험도 점수",
      strength: riskStrengthFromScore(scoring.riskScore)
    });
  }

  if (scoring.growthScore < 50 || (isNumber(metrics.revenueGrowthYoY) && metrics.revenueGrowthYoY < 0.05)) {
    items.push({
      point: "성장 둔화 가능성이 논쟁의 핵심입니다.",
      evidence: `성장성 점수 ${scoring.growthScore}점, 매출 성장률 YoY ${percent(metrics.revenueGrowthYoY)}입니다.`,
      relatedMetric: "매출 성장률 YoY / 성장성 점수",
      strength: scoring.growthScore < 35 || (isNumber(metrics.revenueGrowthYoY) && metrics.revenueGrowthYoY < 0) ? "high" : "medium"
    });
  }

  if (scoring.cashflowScore < 50 || (isNumber(metrics.freeCashFlow) && metrics.freeCashFlow <= 0)) {
    items.push({
      point: "현금흐름 방어력이 충분한지 확인해야 합니다.",
      evidence: `현금흐름 점수 ${scoring.cashflowScore}점, FCF ${compactNumber(metrics.freeCashFlow, stock.currency)}, FCF Yield ${percent(metrics.fcfYield)}입니다.`,
      relatedMetric: "FCF / FCF Yield",
      strength: scoring.cashflowScore < 35 || (isNumber(metrics.freeCashFlow) && metrics.freeCashFlow < 0) ? "high" : "medium"
    });
  }

  if (
    scoring.financialSafetyScore < 50 ||
    (isNumber(metrics.debtToEquity) && metrics.debtToEquity > 1.5) ||
    (isNumber(metrics.interestCoverage) && metrics.interestCoverage < 3)
  ) {
    items.push({
      point: "부채와 이자 부담이 업황 악화 시 리스크로 커질 수 있습니다.",
      evidence: `재무 안정성 ${scoring.financialSafetyScore}점, 부채비율 ${ratio(metrics.debtToEquity)}, 이자보상배율 ${ratio(metrics.interestCoverage)}입니다.`,
      relatedMetric: "부채비율 / 이자보상배율",
      strength: scoring.financialSafetyScore < 35 ? "high" : "medium"
    });
  }

  if (metricCount(stock) >= 5) {
    items.push({
      point: "핵심 지표 공백이 많아 결론의 신뢰도를 낮춥니다.",
      evidence: `주요 재무지표 중 ${metricCount(stock)}개 항목이 비어 있습니다.`,
      relatedMetric: "데이터 채움률",
      strength: metricCount(stock) >= 8 ? "high" : "medium"
    });
  }

  if (scoring.peerValuationAdjustment?.applied && scoring.peerValuationAdjustment.delta < 0) {
    items.push({
      point: "동종업계 비교에서 밸류에이션 보정이 불리하게 작동했습니다.",
      evidence: `${scoring.peerValuationAdjustment.summary} (${scoring.peerValuationAdjustment.delta}점 보정)`,
      relatedMetric: "동종업계 상대평가",
      strength: scoring.peerValuationAdjustment.delta <= -8 ? "high" : "medium"
    });
  }

  scoring.riskSignals.slice(0, 3).forEach((signal) => {
    items.push({
      point: signal,
      evidence: "규칙 기반 위험 신호에 포함된 항목입니다.",
      relatedMetric: "위험 신호",
      strength: "medium"
    });
  });

  return ensureArgumentCount(items, [
    {
      point: "현재 데이터만으로는 기대치가 가격에 얼마나 반영됐는지 단정하기 어렵습니다.",
      evidence: `현재가 ${compactNumber(stock.price, stock.currency)}, 시가총액 ${compactNumber(stock.marketCap, stock.currency)}입니다.`,
      relatedMetric: "현재가 / 시가총액",
      strength: "medium"
    },
    {
      point: "실적 업데이트 전까지 성장성과 마진의 지속성을 별도로 검증해야 합니다.",
      evidence: `영업이익률 ${percent(metrics.operatingMargin)}, 매출 성장률 ${percent(metrics.revenueGrowthYoY)}입니다.`,
      relatedMetric: "영업이익률 / 매출 성장률",
      strength: "low"
    },
    {
      point: "포트폴리오 비중이 큰 종목이라면 단일 종목 노출 리스크가 커질 수 있습니다.",
      evidence: "현재 화면의 기업 데이터에는 개인 포트폴리오 비중이 포함되지 않습니다.",
      relatedMetric: "포트폴리오 비중",
      strength: "low"
    }
  ]);
}

function buildBullArguments(stock: StockData, scoring: ScoringResult): DebateArgument[] {
  const { metrics } = stock;
  const items: DebateArgument[] = [];

  if (scoring.qualityScore >= 60 || (isNumber(metrics.roe) && metrics.roe > 0.12) || (isNumber(metrics.operatingMargin) && metrics.operatingMargin > 0.15)) {
    items.push({
      point: "수익성 지표가 사업 모델의 방어력을 뒷받침합니다.",
      evidence: `수익성 점수 ${scoring.qualityScore}점, ROE ${percent(metrics.roe)}, 영업이익률 ${percent(metrics.operatingMargin)}입니다.`,
      relatedMetric: "ROE / 영업이익률",
      strength: strengthFromScore(scoring.qualityScore)
    });
  }

  if (scoring.growthScore >= 60 || (isNumber(metrics.revenueGrowthYoY) && metrics.revenueGrowthYoY > 0.1)) {
    items.push({
      point: "성장성 점수가 양호하면 높은 기대를 일부 설명할 수 있습니다.",
      evidence: `성장성 점수 ${scoring.growthScore}점, 매출 성장률 YoY ${percent(metrics.revenueGrowthYoY)}, EPS 성장률 YoY ${percent(metrics.epsGrowthYoY)}입니다.`,
      relatedMetric: "성장성 점수 / 매출 성장률",
      strength: strengthFromScore(scoring.growthScore)
    });
  }

  if (scoring.cashflowScore >= 60 || (isNumber(metrics.freeCashFlow) && metrics.freeCashFlow > 0)) {
    items.push({
      point: "현금창출력이 확인되면 장기 투자 논리의 질이 높아집니다.",
      evidence: `현금흐름 점수 ${scoring.cashflowScore}점, 영업현금흐름 ${compactNumber(metrics.operatingCashFlow, stock.currency)}, FCF ${compactNumber(metrics.freeCashFlow, stock.currency)}입니다.`,
      relatedMetric: "OCF / FCF",
      strength: strengthFromScore(scoring.cashflowScore)
    });
  }

  if (scoring.financialSafetyScore >= 60 || (isNumber(metrics.debtToEquity) && metrics.debtToEquity < 1)) {
    items.push({
      point: "재무 안정성이 양호하면 경기 둔화 구간의 버틸 힘이 커집니다.",
      evidence: `재무 안정성 ${scoring.financialSafetyScore}점, 부채비율 ${ratio(metrics.debtToEquity)}, 이자보상배율 ${ratio(metrics.interestCoverage)}입니다.`,
      relatedMetric: "재무 안정성 점수",
      strength: strengthFromScore(scoring.financialSafetyScore)
    });
  }

  if (scoring.attractivenessScore >= 65 && scoring.riskScore <= 60) {
    items.push({
      point: "현재 점수 산식에서는 매력도와 위험도의 균형이 비교적 우호적입니다.",
      evidence: `투자 매력도 ${scoring.attractivenessScore}점, 위험도 ${scoring.riskScore}점입니다.`,
      relatedMetric: "투자 매력도 / 위험도",
      strength: scoring.attractivenessScore >= 75 && scoring.riskScore <= 45 ? "high" : "medium"
    });
  }

  if (scoring.peerValuationAdjustment?.applied && scoring.peerValuationAdjustment.delta > 0) {
    items.push({
      point: "동종업계 비교에서 상대적으로 우호적인 보정이 적용됐습니다.",
      evidence: `${scoring.peerValuationAdjustment.summary} (+${scoring.peerValuationAdjustment.delta}점 보정)`,
      relatedMetric: "동종업계 상대평가",
      strength: scoring.peerValuationAdjustment.delta >= 8 ? "high" : "medium"
    });
  }

  scoring.positiveSignals.slice(0, 3).forEach((signal) => {
    items.push({
      point: signal,
      evidence: "규칙 기반 긍정 신호에 포함된 항목입니다.",
      relatedMetric: "긍정 신호",
      strength: "medium"
    });
  });

  return ensureArgumentCount(items, [
    {
      point: "현재 데이터에서 확인되는 강점은 장기 논리의 출발점이 될 수 있습니다.",
      evidence: `종합 등급은 ${scoring.rating}, 매력도는 ${scoring.attractivenessScore}점입니다.`,
      relatedMetric: "종합 진단",
      strength: "medium"
    },
    {
      point: "마진과 현금흐름이 유지된다면 밸류에이션 부담을 일부 완화할 수 있습니다.",
      evidence: `영업이익률 ${percent(metrics.operatingMargin)}, FCF Yield ${percent(metrics.fcfYield)}입니다.`,
      relatedMetric: "영업이익률 / FCF Yield",
      strength: "low"
    },
    {
      point: "사업 리스크가 제한적이라면 점수 변동성이 낮아질 수 있습니다.",
      evidence: stock.businessRisks.length > 0 ? stock.businessRisks.slice(0, 2).join(" / ") : "제공된 사업 리스크가 많지 않습니다.",
      relatedMetric: "사업 리스크",
      strength: "low"
    }
  ]);
}

function buildSupportedData(stock: StockData, scoring: ScoringResult) {
  const items = [
    `투자 매력도 ${scoring.attractivenessScore}점과 위험도 ${scoring.riskScore}점은 규칙 기반 산식으로 확인됩니다.`,
    `수익성 ${scoring.qualityScore}점, 성장성 ${scoring.growthScore}점, 밸류에이션 ${scoring.valuationScore}점이 제공됩니다.`,
    `PER ${ratio(stock.metrics.per)}, PSR ${ratio(stock.metrics.psr)}, FCF Yield ${percent(stock.metrics.fcfYield)}를 확인할 수 있습니다.`
  ];

  if (scoring.peerValuationAdjustment?.applied) {
    items.push(`동종업계 비교 보정은 ${scoring.peerValuationAdjustment.summary}`);
  }

  if (stock.historical.revenue.length > 0 || stock.historical.freeCashFlow.length > 0) {
    items.push("연간 재무 추이와 일부 분기 추이는 화면의 차트 데이터로 확인됩니다.");
  }

  return items.slice(0, 5);
}

function buildUncertainData(stock: StockData, scoring: ScoringResult, userThesis: string | null) {
  const items = [
    "향후 수요, 경쟁 구도, 경영진 가이던스는 현재 재무 데이터만으로 단정할 수 없습니다.",
    "현재 가격이 미래 기대를 얼마나 선반영했는지는 추가 비교와 실적 업데이트가 필요합니다.",
    "뉴스, 수주, 제품 사이클, 규제 변화 같은 외부 변수는 이 분석에 포함되지 않습니다."
  ];

  if (metricCount(stock) >= 5) {
    items.unshift(`핵심 재무지표 ${metricCount(stock)}개가 비어 있어 일부 쟁점은 판단력이 낮습니다.`);
  }
  if (scoring.peerValuationAdjustment && !scoring.peerValuationAdjustment.applied) {
    items.push("동종업계 비교군이 충분하지 않아 상대평가 해석은 제한적입니다.");
  }
  if (userThesis) {
    items.push("사용자 투자 아이디어의 외부 근거는 입력 문장만으로 검증할 수 없습니다.");
  }

  return items.slice(0, 5);
}

function buildKeyDisagreements(bull: DebateArgument[], bear: DebateArgument[]) {
  const pairs = [
    {
      issue: "성장 지속성",
      bullView: bull.find((item) => item.relatedMetric?.includes("성장"))?.point ?? "성장 점수가 유지되면 장기 논리가 강화됩니다.",
      bearView: bear.find((item) => item.relatedMetric?.includes("성장"))?.point ?? "성장 둔화가 나타나면 현재 기대는 약해질 수 있습니다.",
      dataToWatch: "매출 성장률 YoY, EPS 성장률 YoY"
    },
    {
      issue: "밸류에이션 정당화",
      bullView: bull.find((item) => item.relatedMetric?.includes("FCF") || item.relatedMetric?.includes("수익"))?.point ?? "수익성과 현금흐름이 높으면 가격 부담을 일부 설명할 수 있습니다.",
      bearView: bear.find((item) => item.relatedMetric?.includes("PER") || item.relatedMetric?.includes("밸류"))?.point ?? "PER와 PSR이 높으면 기대치가 선반영됐을 수 있습니다.",
      dataToWatch: "Trailing PER, Forward PER, PSR, FCF Yield"
    },
    {
      issue: "마진 방어력",
      bullView: "영업이익률이 유지되면 성장의 질이 높게 해석됩니다.",
      bearView: "마진이 훼손되면 매출 성장도 이익 성장으로 연결되지 않을 수 있습니다.",
      dataToWatch: "영업이익률, 순이익률"
    },
    {
      issue: "현금흐름 안정성",
      bullView: bull.find((item) => item.relatedMetric?.includes("FCF") || item.relatedMetric?.includes("OCF"))?.point ?? "FCF가 양수이면 재투자와 주주환원 여력이 생깁니다.",
      bearView: bear.find((item) => item.relatedMetric?.includes("FCF"))?.point ?? "FCF가 약하면 회계상 이익의 질을 재검토해야 합니다.",
      dataToWatch: "영업현금흐름, FCF, FCF Yield"
    },
    {
      issue: "재무 안정성과 변동성",
      bullView: bull.find((item) => item.relatedMetric?.includes("재무"))?.point ?? "부채 부담이 낮으면 하방 방어력이 커집니다.",
      bearView: bear.find((item) => item.relatedMetric?.includes("부채"))?.point ?? "부채와 이자 부담은 업황 둔화 시 위험을 키울 수 있습니다.",
      dataToWatch: "부채비율, 이자보상배율"
    }
  ];

  return pairs.slice(0, 5);
}

function buildDataNeeded(stock: StockData, scoring: ScoringResult) {
  const checklistItems = buildMonitoringChecklist(stock, scoring).map((item) => ({
    metric: item.label,
    reason: item.reason,
    positiveSignal: item.condition.includes("회복") ? item.condition : `${item.current}가 개선되거나 안정적으로 유지되는지 확인합니다.`,
    negativeSignal: item.condition
  }));

  return [
    ...checklistItems,
    {
      metric: "실적 가이던스",
      reason: "현재 성장 기대가 실제 전망과 맞는지 확인하기 위해 필요합니다.",
      positiveSignal: "매출과 마진 가이던스가 유지되거나 상향됩니다.",
      negativeSignal: "가이던스 하향 또는 비용 증가 설명이 반복됩니다."
    },
    {
      metric: "동종업계 밸류에이션",
      reason: "절대 PER/PSR만으로는 가격 부담을 해석하기 어렵습니다.",
      positiveSignal: "성장률 대비 상대 밸류에이션 부담이 낮아집니다.",
      negativeSignal: "비교군 대비 성장 둔화와 고평가가 동시에 나타납니다."
    }
  ].slice(0, 5);
}

function getStrongestPoint(items: DebateArgument[]) {
  return items.find((item) => item.strength === "high") ?? items[0];
}

export function buildRuleBasedDebateAnalysis({
  stock,
  scoring,
  peerComparison,
  userThesis
}: {
  stock: StockData;
  scoring: ScoringResult;
  peerComparison?: PeerComparisonResult;
  userThesis?: string | null;
}): DebateAnalysis {
  const prosecutorArguments = buildBearArguments(stock, scoring);
  const defenseArguments = buildBullArguments(stock, scoring);
  const strongestBear = getStrongestPoint(prosecutorArguments);
  const strongestBull = getStrongestPoint(defenseArguments);
  const thesisText = userThesis?.trim() ? `사용자 아이디어: "${userThesis.trim()}" ` : "";
  const peerNote =
    peerComparison && peerComparison.items.length > 1
      ? `비교군 ${peerComparison.items.length}개가 일부 해석에 참고됩니다.`
      : "비교군 데이터는 제한적으로만 참고됩니다.";

  return {
    ticker: stock.ticker,
    companyName: stock.companyName,
    source: "rule-based-fallback",
    generatedAt: new Date().toISOString(),
    userThesis: userThesis?.trim() || null,
    coreDebate: {
      title: "핵심 논쟁 요약",
      summary: `${thesisText}이 종목의 핵심 논쟁은 ${strongestBull.point.replace(/\.$/, "")}는 점과 ${strongestBear.point.replace(/\.$/, "")}는 점 중 어느 쪽이 더 중요한지입니다. ${peerNote}`
    },
    prosecutor: {
      title: "검사 측 주장 · Bear Case",
      thesis: "현재 데이터는 기대치, 밸류에이션, 위험 신호를 먼저 검증해야 한다는 쪽에 무게를 둡니다.",
      arguments: prosecutorArguments
    },
    defense: {
      title: "변호인 측 주장 · Bull Case",
      thesis: "현재 데이터에서 확인되는 수익성, 성장성, 현금흐름 강점은 투자 아이디어의 근거가 될 수 있습니다.",
      arguments: defenseArguments
    },
    judge: {
      title: "판사 의견 · Neutral Judge",
      neutralSummary: "양쪽 주장은 모두 일부 데이터 근거가 있지만, 제공된 재무지표만으로 미래 수요와 가격 반영 정도를 단정할 수는 없습니다.",
      whatIsSupportedByData: buildSupportedData(stock, scoring),
      whatIsUncertain: buildUncertainData(stock, scoring, userThesis?.trim() || null),
      finalNote: "최종 결론은 매수·매도·보유가 아니라, 성장 지속성·밸류에이션 정당화·현금흐름 방어력을 판단 전 확인해야 한다는 것입니다."
    },
    keyDisagreements: buildKeyDisagreements(defenseArguments, prosecutorArguments),
    dataNeeded: buildDataNeeded(stock, scoring),
    limitations: [
      "외부 뉴스, 실시간 수주, 경영진 가이던스, 애널리스트 전망은 포함하지 않았습니다.",
      "재무 데이터 provider가 제공하지 않는 지표는 임의로 추정하지 않았습니다.",
      "포트폴리오 내 실제 비중과 세금, 수수료, 개인 투자 목적은 반영하지 않았습니다."
    ],
    disclaimer: DISCLAIMER
  };
}

export { DISCLAIMER as DEBATE_DISCLAIMER };
