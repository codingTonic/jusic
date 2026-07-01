import { NextRequest, NextResponse } from "next/server";
import { getSp500Heatmap } from "@/lib/sp500Heatmap";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const refresh = searchParams.get("refresh") === "1";
  const rawLimit = Number(searchParams.get("limit"));
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(520, Math.floor(rawLimit)) : undefined;

  try {
    const heatmap = await getSp500Heatmap({ refresh, limit });
    return NextResponse.json(heatmap);
  } catch (error) {
    console.error("Failed to build S&P500 heatmap:", error);
    return NextResponse.json(
      {
        error: "S&P500 히트맵 데이터를 불러오지 못했습니다."
      },
      { status: 500 }
    );
  }
}
