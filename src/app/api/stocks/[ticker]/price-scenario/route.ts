import { NextResponse } from "next/server";
import { getAiPriceScenario } from "@/lib/gemini";
import {
  getCurrentPeerComparisonItem,
  getPeerComparison,
  getStockDetail,
  type PeerComparisonResult
} from "@/lib/stockService";
import { percent, ratio } from "@/lib/format";

interface RouteContext {
  params: {
    ticker: string;
  };
}

export const dynamic = "force-dynamic";

const buildPeerContext = (comparison: PeerComparisonResult) => {
  if (comparison.items.length < 2) {
    return `${comparison.label}\n${comparison.basis}\n비교 가능한 종목 수가 부족합니다.`;
  }

  const rows = comparison.items.map((item) => {
    const prefix = item.isCurrent ? "[현재 종목]" : "[비교 종목]";

    return [
      `${prefix} ${item.stock.ticker} ${item.stock.companyName}`,
      `등급: ${item.scoring.rating}`,
      `매력도: ${item.scoring.attractivenessScore}/100`,
      `위험도: ${item.scoring.riskScore}/100`,
      `매출성장률 YoY: ${percent(item.stock.metrics.revenueGrowthYoY)}`,
      `Trailing PER: ${ratio(item.stock.metrics.per)}`,
      `Forward PER: ${ratio(item.stock.metrics.forwardPer ?? null)}`,
      `FCF Yield: ${percent(item.stock.metrics.fcfYield)}`
    ].join(", ");
  });

  return [`${comparison.label}`, comparison.basis, ...rows].join("\n");
};

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const result = await getStockDetail(decodeURIComponent(params.ticker));

    if (!result) {
      return NextResponse.json({ error: "Ticker not found" }, { status: 404 });
    }

    const { stock } = result;
    const peerComparison = await getPeerComparison(stock);
    const currentPeerItem = getCurrentPeerComparisonItem(peerComparison);
    const scoring = currentPeerItem?.scoring ?? result.scoring;
    const aiPriceScenario = await getAiPriceScenario(stock, scoring, buildPeerContext(peerComparison));

    return NextResponse.json({ aiPriceScenario });
  } catch (error) {
    console.error("AI price scenario route handler error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
