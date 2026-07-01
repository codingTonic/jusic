import { describe, expect, it } from "vitest";
import { parseSp500UniverseCsv } from "@/lib/sp500Heatmap";

describe("S&P500 heatmap universe parser", () => {
  it("parses S&P500 constituent CSV and converts dot tickers for Yahoo quotes", () => {
    const csv = [
      "Symbol,Security,GICS Sector,GICS Sub-Industry,Headquarters Location,Date added,CIK,Founded",
      "BRK.B,Berkshire Hathaway,Financials,Multi-Sector Holdings,\"Omaha, Nebraska\",2010-02-16,1067983,1839",
      "NVDA,NVIDIA,Information Technology,Semiconductors,\"Santa Clara, California\",2001-11-30,1045810,1993",
      "GOOGL,\"Alphabet Inc. (Class A)\",Communication Services,Interactive Media & Services,\"Mountain View, California\",2006-04-03,1652044,1998"
    ].join("\n");

    const items = parseSp500UniverseCsv(csv);

    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      symbol: "BRK.B",
      yahooSymbol: "BRK-B",
      name: "Berkshire Hathaway",
      sector: "Financials"
    });
    expect(items[2]).toMatchObject({
      symbol: "GOOGL",
      name: "Alphabet Inc. (Class A)",
      sector: "Communication Services",
      industry: "Interactive Media & Services"
    });
  });

  it("returns an empty universe when required headers are missing", () => {
    const items = parseSp500UniverseCsv("Ticker,Name,Sector\nAAPL,Apple,Technology");

    expect(items).toEqual([]);
  });
});
