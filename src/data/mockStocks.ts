import type { StockData } from "@/types/stock";

export const mockStocks: StockData[] = [
  {
    ticker: "META",
    companyName: "Meta Platforms",
    exchange: "NASDAQ",
    sector: "Communication Services",
    industry: "Interactive Media & Services",
    currency: "USD",
    price: 636.25,
    marketCap: 1590000000000,
    dataDate: "2026-05-31",
    metrics: {
      per: 28.4,
      forwardPer: 24.8,
      pbr: 8.6,
      psr: 9.2,
      roe: 0.34,
      operatingMargin: 0.38,
      netMargin: 0.29,
      revenueGrowthYoY: 0.21,
      epsGrowthYoY: 0.36,
      fcfYield: 0.035,
      debtToEquity: 0.22,
      interestCoverage: 46.5,
      operatingCashFlow: 70500000000,
      freeCashFlow: 43000000000
    },
    historical: {
      revenue: [
        { year: 2021, value: 117900000000 },
        { year: 2022, value: 116600000000 },
        { year: 2023, value: 134900000000 },
        { year: 2024, value: 164500000000 },
        { year: 2025, value: 199100000000 }
      ],
      operatingIncome: [
        { year: 2021, value: 46750000000 },
        { year: 2022, value: 28940000000 },
        { year: 2023, value: 46750000000 },
        { year: 2024, value: 62300000000 },
        { year: 2025, value: 75600000000 }
      ],
      freeCashFlow: [
        { year: 2021, value: 39100000000 },
        { year: 2022, value: 19200000000 },
        { year: 2023, value: 43700000000 },
        { year: 2024, value: 49200000000 },
        { year: 2025, value: 43000000000 }
      ],
      per: [
        { year: 2021, value: 24.5 },
        { year: 2022, value: 12.8 },
        { year: 2023, value: 31.1 },
        { year: 2024, value: 27.9 },
        { year: 2025, value: 28.4 }
      ],
      price: [
        { date: "2021-12-31", value: 336.35 },
        { date: "2022-12-31", value: 120.34 },
        { date: "2023-12-31", value: 353.96 },
        { date: "2024-12-31", value: 502.84 },
        { date: "2025-12-31", value: 636.25 }
      ]
    },
    businessRisks: [
      "AI 인프라 CAPEX 증가가 잉여현금흐름을 압박할 수 있습니다.",
      "광고 매출 의존도가 높습니다.",
      "규제 및 개인정보 보호 정책 변화에 민감합니다."
    ]
  },
  {
    ticker: "AAPL",
    companyName: "Apple",
    exchange: "NASDAQ",
    sector: "Information Technology",
    industry: "Consumer Electronics",
    currency: "USD",
    price: 204.15,
    marketCap: 3080000000000,
    dataDate: "2026-05-31",
    metrics: {
      per: 31.2,
      forwardPer: 27.6,
      pbr: 42.5,
      psr: 8.1,
      roe: 1.35,
      operatingMargin: 0.31,
      netMargin: 0.24,
      revenueGrowthYoY: 0.02,
      epsGrowthYoY: 0.05,
      fcfYield: 0.032,
      debtToEquity: 1.6,
      interestCoverage: 32.4,
      operatingCashFlow: 118000000000,
      freeCashFlow: 99000000000
    },
    historical: {
      revenue: [
        { year: 2021, value: 365800000000 },
        { year: 2022, value: 394300000000 },
        { year: 2023, value: 383300000000 },
        { year: 2024, value: 391000000000 },
        { year: 2025, value: 399000000000 }
      ],
      operatingIncome: [
        { year: 2021, value: 108900000000 },
        { year: 2022, value: 119400000000 },
        { year: 2023, value: 114300000000 },
        { year: 2024, value: 123200000000 },
        { year: 2025, value: 124000000000 }
      ],
      freeCashFlow: [
        { year: 2021, value: 92900000000 },
        { year: 2022, value: 111400000000 },
        { year: 2023, value: 99500000000 },
        { year: 2024, value: 108800000000 },
        { year: 2025, value: 99000000000 }
      ],
      per: [
        { year: 2021, value: 29.1 },
        { year: 2022, value: 24.3 },
        { year: 2023, value: 30.4 },
        { year: 2024, value: 34.8 },
        { year: 2025, value: 31.2 }
      ],
      price: [
        { date: "2021-12-31", value: 177.57 },
        { date: "2022-12-31", value: 129.93 },
        { date: "2023-12-31", value: 192.53 },
        { date: "2024-12-31", value: 200.25 },
        { date: "2025-12-31", value: 204.15 }
      ]
    },
    businessRisks: [
      "서비스와 신제품 모멘텀 대비 하드웨어 성장률 둔화 가능성이 있습니다.",
      "높은 브랜드 프리미엄이 밸류에이션 부담으로 이어질 수 있습니다.",
      "중국 및 공급망 노출도가 실적 변동 요인이 될 수 있습니다."
    ]
  },
  {
    ticker: "TSLA",
    companyName: "Tesla",
    exchange: "NASDAQ",
    sector: "Consumer Discretionary",
    industry: "Electric Vehicles",
    currency: "USD",
    price: 183.72,
    marketCap: 590000000000,
    dataDate: "2026-05-31",
    metrics: {
      per: 78.5,
      forwardPer: 62.4,
      pbr: 10.9,
      psr: 7.8,
      roe: 0.08,
      operatingMargin: 0.075,
      netMargin: 0.055,
      revenueGrowthYoY: 0.16,
      epsGrowthYoY: -0.08,
      fcfYield: 0.002,
      debtToEquity: 0.16,
      interestCoverage: 8.3,
      operatingCashFlow: 12300000000,
      freeCashFlow: 2100000000
    },
    historical: {
      revenue: [
        { year: 2021, value: 53800000000 },
        { year: 2022, value: 81400000000 },
        { year: 2023, value: 96700000000 },
        { year: 2024, value: 102500000000 },
        { year: 2025, value: 118900000000 }
      ],
      operatingIncome: [
        { year: 2021, value: 6500000000 },
        { year: 2022, value: 13600000000 },
        { year: 2023, value: 8900000000 },
        { year: 2024, value: 7100000000 },
        { year: 2025, value: 8900000000 }
      ],
      freeCashFlow: [
        { year: 2021, value: 3500000000 },
        { year: 2022, value: 7600000000 },
        { year: 2023, value: 4400000000 },
        { year: 2024, value: 1200000000 },
        { year: 2025, value: 2100000000 }
      ],
      per: [
        { year: 2021, value: 190.4 },
        { year: 2022, value: 42.1 },
        { year: 2023, value: 68.2 },
        { year: 2024, value: 91.5 },
        { year: 2025, value: 78.5 }
      ],
      price: [
        { date: "2021-12-31", value: 352.26 },
        { date: "2022-12-31", value: 123.18 },
        { date: "2023-12-31", value: 248.48 },
        { date: "2024-12-31", value: 187.44 },
        { date: "2025-12-31", value: 183.72 }
      ]
    },
    businessRisks: [
      "전기차 수요와 가격 정책 변화에 따른 매출 변동성이 큽니다.",
      "PER이 높아 성장 기대가 약화될 때 밸류에이션 조정 위험이 큽니다.",
      "자동차 마진이 낮아지면 수익성 점수가 빠르게 하락할 수 있습니다.",
      "자율주행 및 에너지 사업 기대가 주가에 선반영될 수 있습니다.",
      "경쟁 심화로 판매 단가와 마진이 압박받을 수 있습니다."
    ]
  },
  {
    ticker: "005930",
    companyName: "Samsung Electronics",
    exchange: "KRX",
    sector: "Information Technology",
    industry: "Semiconductors & Hardware",
    currency: "KRW",
    price: 78000,
    marketCap: 465000000000000,
    dataDate: "2026-05-31",
    metrics: {
      per: 14.2,
      forwardPer: 11.8,
      pbr: 1.5,
      psr: 2.2,
      roe: 0.11,
      operatingMargin: 0.18,
      netMargin: 0.13,
      revenueGrowthYoY: 0.09,
      epsGrowthYoY: 0.12,
      fcfYield: 0.045,
      debtToEquity: 0.25,
      interestCoverage: 20.2,
      operatingCashFlow: 66000000000000,
      freeCashFlow: 22000000000000
    },
    historical: {
      revenue: [
        { year: 2021, value: 279600000000000 },
        { year: 2022, value: 302200000000000 },
        { year: 2023, value: 258900000000000 },
        { year: 2024, value: 300800000000000 },
        { year: 2025, value: 327900000000000 }
      ],
      operatingIncome: [
        { year: 2021, value: 51600000000000 },
        { year: 2022, value: 43300000000000 },
        { year: 2023, value: 6600000000000 },
        { year: 2024, value: 32900000000000 },
        { year: 2025, value: 59000000000000 }
      ],
      freeCashFlow: [
        { year: 2021, value: 19000000000000 },
        { year: 2022, value: 9800000000000 },
        { year: 2023, value: -6200000000000 },
        { year: 2024, value: 14000000000000 },
        { year: 2025, value: 22000000000000 }
      ],
      per: [
        { year: 2021, value: 13.4 },
        { year: 2022, value: 10.8 },
        { year: 2023, value: 18.9 },
        { year: 2024, value: 16.2 },
        { year: 2025, value: 14.2 }
      ],
      price: [
        { date: "2021-12-31", value: 78300 },
        { date: "2022-12-31", value: 55300 },
        { date: "2023-12-31", value: 78500 },
        { date: "2024-12-31", value: 74200 },
        { date: "2025-12-31", value: 78000 }
      ]
    },
    businessRisks: [
      "메모리 반도체 사이클에 따라 이익 변동성이 커질 수 있습니다.",
      "대규모 설비투자가 FCF 변동 요인이 될 수 있습니다."
    ]
  }
];
