import { NextResponse } from "next/server";
import { getGeminiDebateAnalysis } from "@/lib/debate/geminiDebate";
import { buildRuleBasedDebateAnalysis } from "@/lib/debate/ruleBasedDebate";
import { getCurrentPeerComparisonItem, getPeerComparison, getStockDetail } from "@/lib/stockService";

interface RouteContext {
  params: {
    ticker: string;
  };
}

export const dynamic = "force-dynamic";

function normalizeUserThesis(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 1200) : null;
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const body = await request.json().catch(() => ({}));
    const userThesis = normalizeUserThesis((body as { userThesis?: unknown }).userThesis);
    const result = await getStockDetail(decodeURIComponent(params.ticker));

    if (!result) {
      return NextResponse.json({ error: "Ticker not found" }, { status: 404 });
    }

    const { stock } = result;
    const peerComparison = await getPeerComparison(stock);
    const currentPeerItem = getCurrentPeerComparisonItem(peerComparison);
    const scoring = currentPeerItem?.scoring ?? result.scoring;
    const geminiAnalysis = await getGeminiDebateAnalysis({
      stock,
      scoring,
      peerComparison,
      userThesis
    });

    if (geminiAnalysis) {
      return NextResponse.json({
        ...geminiAnalysis,
        ticker: stock.ticker,
        companyName: stock.companyName,
        userThesis,
        source: "gemini" as const
      });
    }

    return NextResponse.json(
      buildRuleBasedDebateAnalysis({
        stock,
        scoring,
        peerComparison,
        userThesis
      })
    );
  } catch (error) {
    console.error("Investment debate court route handler error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
