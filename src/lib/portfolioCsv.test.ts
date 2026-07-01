import { describe, expect, it } from "vitest";
import { exportPortfolioHoldingsToCsv, parsePortfolioHoldingsCsv } from "@/lib/portfolioCsv";
import type { PortfolioHolding } from "@/types/portfolio";

const baseHolding = {
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z"
};

describe("portfolio CSV import/export", () => {
  it("exports holdings with escaped memo fields", () => {
    const holdings: PortfolioHolding[] = [
      {
        ...baseHolding,
        id: "nvda",
        ticker: "NVDA",
        quantity: 2,
        averageBuyPrice: 120.5,
        currency: "USD",
        averageFxRate: 1320,
        memo: "장기 보유, AI"
      },
      {
        ...baseHolding,
        id: "samsung",
        ticker: "005930.KS",
        quantity: 10,
        averageBuyPrice: 70000,
        currency: "KRW",
        averageFxRate: null,
        memo: "반도체\n국내"
      }
    ];

    const csv = exportPortfolioHoldingsToCsv(holdings);

    expect(csv).toContain("ticker,quantity,averageBuyPrice,currency,averageFxRate,memo");
    expect(csv).toContain("NVDA,2,120.5,USD,1320,\"장기 보유, AI\"");
    expect(csv).toContain("005930.KS,10,70000,KRW,,\"반도체\n국내\"");
  });

  it("parses exported CSV into portfolio holdings", () => {
    const csv = [
      "ticker,quantity,averageBuyPrice,currency,averageFxRate,memo",
      "NVDA,2,120.5,USD,1320,\"장기 보유, AI\"",
      "005930.KS,10,70000,KRW,,국내 반도체"
    ].join("\n");

    const result = parsePortfolioHoldingsCsv(csv, {
      now: "2026-06-08T00:00:00.000Z",
      createId: (() => {
        let index = 0;
        return () => `holding-${(index += 1)}`;
      })()
    });

    expect(result.errors).toEqual([]);
    expect(result.skippedRows).toBe(0);
    expect(result.holdings).toEqual([
      {
        id: "holding-1",
        ticker: "NVDA",
        quantity: 2,
        averageBuyPrice: 120.5,
        currency: "USD",
        averageFxRate: 1320,
        memo: "장기 보유, AI",
        createdAt: "2026-06-08T00:00:00.000Z",
        updatedAt: "2026-06-08T00:00:00.000Z"
      },
      {
        id: "holding-2",
        ticker: "005930.KS",
        quantity: 10,
        averageBuyPrice: 70000,
        currency: "KRW",
        averageFxRate: null,
        memo: "국내 반도체",
        createdAt: "2026-06-08T00:00:00.000Z",
        updatedAt: "2026-06-08T00:00:00.000Z"
      }
    ]);
  });

  it("accepts Korean header aliases and skips invalid rows", () => {
    const csv = ["종목코드,수량,평균매수가,통화,매수환율,메모", "lg전자,3,100000,KRW,,국내", "BAD,0,100,USD,1300,수량 오류"].join(
      "\n"
    );

    const result = parsePortfolioHoldingsCsv(csv, {
      now: "2026-06-08T00:00:00.000Z",
      createId: () => "imported"
    });

    expect(result.holdings).toHaveLength(1);
    expect(result.holdings[0].ticker).toBe("LG전자");
    expect(result.holdings[0].currency).toBe("KRW");
    expect(result.skippedRows).toBe(1);
    expect(result.errors[0]).toContain("3행");
  });
});
