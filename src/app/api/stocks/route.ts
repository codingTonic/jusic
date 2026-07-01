import { NextResponse } from "next/server";
import { getStockSummaries } from "@/lib/stockService";

export const dynamic = "force-dynamic";

export async function GET() {
  const { stocks, provider } = await getStockSummaries();

  return NextResponse.json({ stocks, provider });
}
