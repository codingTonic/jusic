import { NextResponse } from "next/server";
import { getTrendingStocks } from "@/lib/trendingStocks";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const refresh = searchParams.get("refresh") === "1";
  const rawLimit = Number(searchParams.get("limit"));
  const limit = Number.isFinite(rawLimit) ? rawLimit : 12;

  try {
    const response = await getTrendingStocks({ refresh, limit });
    return NextResponse.json(response);
  } catch (error) {
    console.error("Failed to build trending stocks:", error);
    return NextResponse.json({ message: "오늘 주목 종목을 불러오지 못했습니다." }, { status: 500 });
  }
}
