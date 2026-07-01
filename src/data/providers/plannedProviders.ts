import type { PlannedStockDataProvider } from "./types";

export const plannedStockDataProviders: PlannedStockDataProvider[] = [
  {
    metadata: {
      id: "sec-edgar",
      name: "SEC EDGAR Provider",
      type: "external",
      description: "미국 상장사의 10-K, 10-Q, XBRL 재무제표를 정규화하기 위한 provider 예정 항목입니다.",
      attribution: "SEC EDGAR",
      capabilities: {
        listStocks: false,
        getStockByTicker: true,
        staticUniverse: false,
        realTimePrice: false,
        financialStatements: true,
        valuationMetrics: false
      }
    },
    integrationNotes: [
      "CIK 매핑 테이블을 별도 캐시로 관리합니다.",
      "companyfacts XBRL taxonomy를 StockMetrics와 StockHistorical로 정규화합니다.",
      "시세와 시가총액은 별도 price provider와 결합합니다."
    ]
  },
  {
    metadata: {
      id: "krx",
      name: "KRX Provider",
      type: "external",
      description: "국내 상장사의 시세, 시가총액, 거래소 메타데이터를 보강하기 위한 provider 예정 항목입니다.",
      attribution: "KRX",
      capabilities: {
        listStocks: true,
        getStockByTicker: true,
        staticUniverse: true,
        realTimePrice: true,
        financialStatements: false,
        valuationMetrics: true
      }
    },
    integrationNotes: [
      "종목 universe와 시장 구분을 listStocks 구현에 사용합니다.",
      "가격, 시가총액, PBR/PER 등 시장 지표를 정규화합니다.",
      "OpenDART provider와 조합해 국내 종목의 완성 데이터를 구성합니다."
    ]
  }
];
