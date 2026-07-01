import { NextResponse } from "next/server";
import { getEconomicCalendarWithMarketValues } from "@/lib/economicCalendar";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawLimit = Number(searchParams.get("limit"));
  const limit = Number.isFinite(rawLimit) ? rawLimit : 10;
  const refreshPreviousValues = searchParams.get("refresh") === "1";

  return NextResponse.json(
    await getEconomicCalendarWithMarketValues({
      limit,
      refreshPreviousValues,
      refreshConsensusValues: refreshPreviousValues
    })
  );
}
