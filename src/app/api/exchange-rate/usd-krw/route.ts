import { NextResponse } from "next/server";
import YahooFinance from "yahoo-finance2";

const yf = new YahooFinance({ suppressNotices: ["yahooSurvey", "ripHistorical"] });

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const quote = await yf.quote("KRW=X");
    const rate = typeof quote.regularMarketPrice === "number" ? quote.regularMarketPrice : null;

    if (!rate || !Number.isFinite(rate) || rate <= 0) {
      return NextResponse.json({ rate: null, provider: "Yahoo Finance", error: "USD/KRW 환율을 찾을 수 없습니다." }, { status: 502 });
    }

    return NextResponse.json({
      pair: "USD/KRW",
      rate,
      provider: "Yahoo Finance",
      symbol: "KRW=X",
      asOf: new Date().toISOString()
    });
  } catch (error) {
    return NextResponse.json(
      {
        rate: null,
        provider: "Yahoo Finance",
        error: error instanceof Error ? error.message : "USD/KRW 환율을 불러오지 못했습니다."
      },
      { status: 502 }
    );
  }
}
