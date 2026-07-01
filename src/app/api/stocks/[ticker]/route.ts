import { NextResponse } from "next/server";
import { getCurrentPeerComparisonItem, getPeerComparison, getStockDetail } from "@/lib/stockService";

interface RouteContext {
  params: {
    ticker: string;
  };
}

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: RouteContext) {
  const result = await getStockDetail(decodeURIComponent(params.ticker));

  if (!result) {
    return NextResponse.json({ error: "Ticker not found" }, { status: 404 });
  }

  const peerComparison = await getPeerComparison(result.stock);
  const currentPeerItem = getCurrentPeerComparisonItem(peerComparison);
  const scoring = currentPeerItem?.scoring ?? result.scoring;

  return NextResponse.json({
    stock: result.stock,
    scoring,
    peerComparison,
    provider: result.provider,
    dataType: result.provider.type
  });
}
