import { NextResponse } from "next/server";
import { getCurrentPeerComparisonItem, getPeerComparison, getStockDetail } from "@/lib/stockService";
import { getAiStockAnalysis } from "@/lib/gemini";

interface RouteContext {
  params: {
    ticker: string;
  };
}

export const dynamic = "force-dynamic";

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
    const aiAnalysis = await getAiStockAnalysis(stock, scoring);

    return NextResponse.json({ aiAnalysis });
  } catch (error) {
    console.error("AI Analysis route handler error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
