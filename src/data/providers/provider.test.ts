import { describe, expect, it } from "vitest";
import { getStockDataProvider, listActiveStockDataProviders, listPlannedStockDataProviders } from "@/data/providers";
import { mergeOpenDartFinancials } from "@/data/providers/openDartProvider";
import { normalizeTossInvestAccountSeq } from "@/data/providers/tossInvestClient";
import { mergeTossInvestMarketData, toTossInvestSymbol } from "@/data/providers/tossInvestProvider";

describe("stock data providers", () => {
  it("기본 mock provider를 반환한다", () => {
    const provider = getStockDataProvider();

    expect(provider.metadata.id).toBe("mock");
    expect(provider.metadata.capabilities.getStockByTicker).toBe(true);
  });

  it("mock provider는 ticker를 대소문자 구분 없이 조회한다", async () => {
    const provider = getStockDataProvider("mock");
    const stock = await provider.getStockByTicker("meta");

    expect(stock?.ticker).toBe("META");
  });

  it("활성 provider와 예정 provider를 분리한다", () => {
    const activeProviders = listActiveStockDataProviders();
    const plannedProviders = listPlannedStockDataProviders();

    expect(activeProviders.map((provider) => provider.id)).toContain("mock");
    expect(activeProviders.map((provider) => provider.id)).toContain("opendart");
    expect(plannedProviders.map((provider) => provider.metadata.id)).toEqual(["sec-edgar", "krx"]);
  });

  it("opendart provider는 Yahoo와 OpenDART를 결합하는 하이브리드 provider로 등록된다", () => {
    const provider = getStockDataProvider("opendart");

    expect(provider.metadata.type).toBe("hybrid");
    expect(provider.metadata.capabilities.realTimePrice).toBe(true);
    expect(provider.metadata.capabilities.financialStatements).toBe(true);
  });

  it("tossinvest provider는 Yahoo 재무 데이터와 토스증권 시세를 결합하는 하이브리드 provider로 등록된다", () => {
    const provider = getStockDataProvider("tossinvest");

    expect(provider.metadata.type).toBe("hybrid");
    expect(provider.metadata.capabilities.realTimePrice).toBe(true);
    expect(provider.metadata.capabilities.financialStatements).toBe(true);
  });

  it("미구현 provider를 직접 선택하면 명확한 오류를 던진다", () => {
    expect(() => getStockDataProvider("sec-edgar")).toThrow("아직 구현 예정 provider");
  });

  it("mock provider의 listStocks가 undefined를 받으면 전체 목록을 반환한다", async () => {
    const provider = getStockDataProvider("mock");
    const stocks = await provider.listStocks(undefined);
    expect(stocks.length).toBe(4);
  });

  it("mock provider의 listStocks가 빈 배열을 받으면 빈 배열을 반환한다", async () => {
    const provider = getStockDataProvider("mock");
    const stocks = await provider.listStocks([]);
    expect(stocks.length).toBe(0);
  });

  it("mock provider의 listStocks가 티커 리스트를 받으면 올바르게 필터링 및 매핑한다", async () => {
    const provider = getStockDataProvider("mock");
    const stocks = await provider.listStocks(["meta", "005930.KS"]);
    expect(stocks.map(s => s.ticker)).toContain("META");
    expect(stocks.map(s => s.ticker)).toContain("005930");
    expect(stocks.length).toBe(2);
  });

  it("mock provider는 분기별 차트 데이터를 함께 반환한다", async () => {
    const provider = getStockDataProvider("mock");
    const stock = await provider.getStockByTicker("META");

    expect(stock?.historical.quarterly?.revenue.length).toBe(20);
    expect(stock?.historical.quarterly?.operatingIncome.length).toBe(20);
    expect(stock?.historical.quarterly?.freeCashFlow.length).toBe(20);
    expect(stock?.historical.quarterly?.per.length).toBe(20);
  });

  it("OpenDART 재무제표를 기존 종목 데이터에 병합한다", async () => {
    const provider = getStockDataProvider("mock");
    const baseStock = await provider.getStockByTicker("005930.KS");

    expect(baseStock).not.toBeNull();

    const stock = mergeOpenDartFinancials(baseStock!, {
      corpCode: "00126380",
      corpName: "삼성전자",
      years: [
        {
          year: 2024,
          fsDiv: "CFS",
          revenue: 300_000_000_000_000,
          operatingIncome: 32_000_000_000_000,
          netIncome: 28_000_000_000_000,
          totalAssets: 480_000_000_000_000,
          totalLiabilities: 90_000_000_000_000,
          totalEquity: 390_000_000_000_000,
          operatingCashFlow: 70_000_000_000_000,
          capitalExpenditure: -50_000_000_000_000,
          freeCashFlow: 20_000_000_000_000
        },
        {
          year: 2025,
          fsDiv: "CFS",
          revenue: 330_000_000_000_000,
          operatingIncome: 45_000_000_000_000,
          netIncome: 36_000_000_000_000,
          totalAssets: 500_000_000_000_000,
          totalLiabilities: 100_000_000_000_000,
          totalEquity: 400_000_000_000_000,
          operatingCashFlow: 78_000_000_000_000,
          capitalExpenditure: -52_000_000_000_000,
          freeCashFlow: 26_000_000_000_000
        }
      ]
    });

    expect(stock.historical.revenue.map((item) => item.year)).toEqual([2024, 2025]);
    expect(stock.metrics.revenueGrowthYoY).toBeCloseTo(0.1);
    expect(stock.metrics.operatingMargin).toBeCloseTo(45_000_000_000_000 / 330_000_000_000_000);
    expect(stock.metrics.roe).toBeCloseTo(36_000_000_000_000 / 400_000_000_000_000);
    expect(stock.metrics.debtToEquity).toBeCloseTo(0.25);
    expect(stock.metrics.freeCashFlow).toBe(26_000_000_000_000);
    expect(stock.dataQualityNotes?.join(" ")).toContain("OpenDART");
  });

  it("토스증권 API 심볼 형식으로 한국 종목 접미사를 제거한다", () => {
    expect(toTossInvestSymbol("005930.KS")).toBe("005930");
    expect(toTossInvestSymbol("005930.KQ")).toBe("005930");
    expect(toTossInvestSymbol("AAPL")).toBe("AAPL");
  });

  it("토스증권 계좌 식별값은 숫자 accountSeq만 허용한다", () => {
    expect(normalizeTossInvestAccountSeq("123456789")).toBe("123456789");
    expect(normalizeTossInvestAccountSeq(" 123456789 ")).toBe("123456789");
    expect(normalizeTossInvestAccountSeq("")).toBe("");
    expect(normalizeTossInvestAccountSeq("계좌식별값")).toBeNull();
  });

  it("토스증권 현재가와 종목 기본정보를 기존 종목 데이터에 병합한다", async () => {
    const provider = getStockDataProvider("mock");
    const baseStock = await provider.getStockByTicker("005930.KS");

    expect(baseStock).not.toBeNull();

    const stock = mergeTossInvestMarketData(baseStock!, {
      price: {
        symbol: "005930",
        timestamp: "2026-03-25T09:30:00.123+09:00",
        lastPrice: "72000",
        currency: "KRW"
      },
      info: {
        symbol: "005930",
        name: "삼성전자",
        englishName: "Samsung Electronics",
        market: "KOSPI",
        securityType: "STOCK",
        isCommonShare: true,
        status: "LISTED",
        currency: "KRW",
        sharesOutstanding: "5969782550"
      }
    });

    expect(stock.price).toBe(72000);
    expect(stock.currency).toBe("KRW");
    expect(stock.exchange).toBe("KOSPI");
    expect(stock.marketCap).toBe(5969782550 * 72000);
    expect(stock.dataDate).toBe("2026-03-25");
    expect(stock.dataQualityNotes?.join(" ")).toContain("토스증권 Open API 현재가");
  });
});
