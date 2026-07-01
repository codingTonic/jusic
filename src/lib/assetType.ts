import type { AssetType, ScoringResult, StockData } from "@/types/stock";

export const normalizeAssetType = (value: unknown): AssetType => {
  const normalized = typeof value === "string" ? value.trim().toUpperCase() : "";

  if (normalized === "ETF") return "etf";
  if (normalized === "MUTUALFUND" || normalized === "MUTUAL_FUND" || normalized === "FUND") return "fund";
  if (normalized === "EQUITY" || normalized === "STOCK") return "equity";

  return "unknown";
};

export const getAssetType = (stock: Pick<StockData, "assetType">): AssetType => stock.assetType ?? "equity";

export const isFundLikeAsset = (stock: Pick<StockData, "assetType">) => {
  const assetType = getAssetType(stock);
  return assetType === "etf" || assetType === "fund";
};

export const getAssetTypeLabel = (assetType: AssetType) => {
  if (assetType === "etf") return "ETF";
  if (assetType === "fund") return "펀드";
  if (assetType === "equity") return "개별 기업";
  return "상품 유형 미확인";
};

export const buildFundExcludedScoring = (stock: Pick<StockData, "assetType">): ScoringResult => {
  const assetLabel = getAssetTypeLabel(getAssetType(stock));

  return {
    analysisMode: "etf-excluded",
    isScoringApplicable: false,
    attractivenessScore: 0,
    riskScore: 0,
    qualityScore: 0,
    growthScore: 0,
    valuationScore: 0,
    cashflowScore: 0,
    financialSafetyScore: 0,
    rating: "중립",
    positiveSignals: [`${assetLabel}는 여러 자산을 담은 상품이라 개별 기업 재무제표 점수 대신 별도 ETF 분석 기준이 필요합니다.`],
    riskSignals: [`${assetLabel}는 기업의 매출, 영업이익, FCF, 부채비율 기준 건강진단에서 제외됩니다.`],
    explanation: `${assetLabel}는 개별 기업이 아니므로 현재 기업 재무제표 기반 건강진단 점수를 적용하지 않습니다. 포트폴리오 평가금액과 비중에는 포함되지만, 기업 위험도 순위와 체크리스트에서는 제외됩니다.`
  };
};
