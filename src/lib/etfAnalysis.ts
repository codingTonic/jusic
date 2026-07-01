import type { EtfProfile } from "@/types/stock";

export type EtfSignalTone = "positive" | "neutral" | "warning" | "empty";

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function getTopHoldingConcentration(profile: EtfProfile | null | undefined, limit = 10): number | null {
  const holdings = profile?.topHoldings ?? [];
  if (holdings.length === 0) return null;

  return holdings.slice(0, limit).reduce((sum, holding) => sum + holding.weightPercent, 0);
}

export function getBidAskSpreadPercent(profile: EtfProfile | null | undefined, currentPrice: number | null): number | null {
  if (!profile || !isFiniteNumber(profile.bid) || !isFiniteNumber(profile.ask) || profile.ask <= profile.bid) {
    return null;
  }

  const midpoint = (profile.ask + profile.bid) / 2;
  const denominator = midpoint > 0 ? midpoint : currentPrice;

  if (!isFiniteNumber(denominator) || denominator <= 0) {
    return null;
  }

  return (profile.ask - profile.bid) / denominator;
}

export function getNavGapPercent(profile: EtfProfile | null | undefined, currentPrice: number | null): number | null {
  if (!profile || !isFiniteNumber(profile.navPrice) || !isFiniteNumber(currentPrice) || profile.navPrice <= 0) {
    return null;
  }

  return (currentPrice - profile.navPrice) / profile.navPrice;
}

export function getEtfSignalTone(metric: "expense" | "assets" | "spread" | "concentration", value: number | null): EtfSignalTone {
  if (!isFiniteNumber(value)) return "empty";

  if (metric === "expense") {
    if (value <= 0.0015) return "positive";
    if (value <= 0.006) return "neutral";
    return "warning";
  }

  if (metric === "assets") {
    if (value >= 10_000_000_000) return "positive";
    if (value >= 1_000_000_000) return "neutral";
    return "warning";
  }

  if (metric === "spread") {
    if (value <= 0.001) return "positive";
    if (value <= 0.005) return "neutral";
    return "warning";
  }

  if (value <= 0.3) return "positive";
  if (value <= 0.5) return "neutral";
  return "warning";
}

export function getEtfDataCoverage(profile: EtfProfile | null | undefined) {
  const fields = [
    { label: "운용보수", available: isFiniteNumber(profile?.expenseRatio) },
    { label: "순자산", available: isFiniteNumber(profile?.totalAssets) },
    { label: "NAV", available: isFiniteNumber(profile?.navPrice) },
    { label: "배당수익률", available: isFiniteNumber(profile?.dividendYield) },
    { label: "상위 보유 종목", available: (profile?.topHoldings ?? []).length > 0 },
    { label: "섹터 비중", available: (profile?.sectorWeightings ?? []).length > 0 },
    { label: "자산 배분", available: [profile?.stockPosition, profile?.bondPosition, profile?.cashPosition].some(isFiniteNumber) },
    { label: "거래 스프레드", available: isFiniteNumber(profile?.bid) && isFiniteNumber(profile?.ask) }
  ];

  return {
    available: fields.filter((field) => field.available).length,
    total: fields.length,
    missingLabels: fields.filter((field) => !field.available).map((field) => field.label)
  };
}
