import { NextResponse } from "next/server";
import { searchStocks } from "@/lib/stockService";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const result = await searchStocks(query);

  return NextResponse.json(result);
}
