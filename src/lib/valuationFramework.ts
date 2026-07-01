import { compactNumber, percent, ratio } from "@/lib/format";
import type { StockData } from "@/types/stock";

export type ValuationFrameworkTone = "growth" | "asset" | "cashflow" | "cyclical" | "balanced";

export interface ValuationFrameworkMetric {
  label: string;
  value: string;
  role: "주요" | "보조" | "주의";
  description: string;
}

export interface ValuationFramework {
  category: string;
  model: string;
  tone: ValuationFrameworkTone;
  reason: string;
  primaryMethods: string[];
  supportingMethods: string[];
  metricFocus: ValuationFrameworkMetric[];
  cautions: string[];
}

const includesAny = (text: string, keywords: string[]) => keywords.some((keyword) => text.includes(keyword));

const buildContext = (stock: StockData) => `${stock.sector} ${stock.industry}`.toLowerCase();

const metric = (
  label: string,
  value: string,
  role: ValuationFrameworkMetric["role"],
  description: string
): ValuationFrameworkMetric => ({ label, value, role, description });

export const getValuationFramework = (stock: StockData): ValuationFramework => {
  const context = buildContext(stock);
  const { metrics, currency } = stock;

  if (
    includesAny(context, [
      "reit",
      "real estate investment",
      "equity real estate",
      "리츠",
      "부동산투자"
    ])
  ) {
    return {
      category: "리츠/부동산",
      model: "P/FFO·P/AFFO + 배당 안정성",
      tone: "cashflow",
      reason:
        "리츠는 순이익보다 임대 현금흐름과 배당 지속성이 중요합니다. 감가상각 영향이 커서 일반 PER만으로 판단하면 왜곡될 수 있습니다.",
      primaryMethods: ["FFO/AFFO 기반 가격 부담 확인", "배당 지속성과 점유율 확인", "부채와 이자비용 부담 점검"],
      supportingMethods: ["PBR은 순자산가치 보조 지표로 활용", "금리 변화에 따른 할인율 민감도 확인"],
      metricFocus: [
        metric("FCF Yield", percent(metrics.fcfYield), "주요", "현금흐름이 시가총액 대비 어느 정도인지 봅니다."),
        metric("FCF", compactNumber(metrics.freeCashFlow, currency), "주요", "배당과 재투자를 감당할 현금 여력을 봅니다."),
        metric("이자보상배율", ratio(metrics.interestCoverage), "주요", "금리 상승기에 이자 부담을 버틸 수 있는지 봅니다."),
        metric("PBR", ratio(metrics.pbr), "보조", "순자산가치 대비 가격 수준을 보조적으로 확인합니다.")
      ],
      cautions: ["현재 provider에는 FFO/AFFO가 없어 FCF와 부채 지표를 대체 지표로 표시합니다."]
    };
  }

  if (
    includesAny(context, [
      "financial",
      "bank",
      "insurance",
      "capital markets",
      "credit",
      "금융",
      "은행",
      "보험",
      "증권"
    ])
  ) {
    return {
      category: "금융/보험",
      model: "PBR + ROE 중심",
      tone: "asset",
      reason:
        "금융사는 자본을 활용해 이익을 만드는 업종이라 장부가치 대비 가격과 자본 효율성이 핵심입니다. 제조업식 부채비율 해석은 맞지 않을 수 있습니다.",
      primaryMethods: ["PBR로 장부가치 대비 가격 확인", "ROE로 자본 효율성 확인", "대손·자본비율·금리 민감도 점검"],
      supportingMethods: ["Trailing PER과 Forward PER은 충당금과 경기 사이클을 감안해 보조적으로 해석", "배당성향과 규제 자본은 추가 데이터로 보강 필요"],
      metricFocus: [
        metric("PBR", ratio(metrics.pbr), "주요", "순자산 대비 가격이 얼마나 높은지 봅니다."),
        metric("ROE", percent(metrics.roe), "주요", "자본으로 얼마나 효율적으로 이익을 만드는지 봅니다."),
        metric("Trailing PER", ratio(metrics.per), "보조", "확정 이익 기준 가격 부담을 보조적으로 봅니다."),
        metric("Forward PER", ratio(metrics.forwardPer ?? null), "보조", "예상 이익 기준 가격 부담을 봅니다."),
        metric("부채비율", ratio(metrics.debtToEquity), "주의", "금융업은 부채가 영업 구조라 일반 기업 기준과 다르게 봐야 합니다.")
      ],
      cautions: ["금융사는 일반 기업의 부채비율 기준을 그대로 적용하면 위험이 과대평가될 수 있습니다."]
    };
  }

  if (
    includesAny(context, [
      "software",
      "internet",
      "interactive",
      "platform",
      "application",
      "cloud",
      "it services",
      "소프트웨어",
      "플랫폼",
      "인터넷",
      "클라우드"
    ])
  ) {
    return {
      category: "소프트웨어/플랫폼",
      model: "성장성 + 매출배수 + 현금화 능력",
      tone: "growth",
      reason:
        "소프트웨어 기업은 성장 단계에 따라 순이익이 크게 흔들립니다. 매출 성장, 마진 개선, FCF 전환을 함께 봐야 가격 부담을 더 현실적으로 해석할 수 있습니다.",
      primaryMethods: ["매출 성장률로 시장 확장 속도 확인", "영업이익률로 성장의 질 확인", "PSR과 FCF Yield를 함께 확인"],
      supportingMethods: ["Trailing PER는 이익이 안정화된 뒤 의미가 커지고, Forward PER는 전망 변화에 민감함", "유지율, 가격 결정력, AI·인프라 비용은 정성 점검 필요"],
      metricFocus: [
        metric("매출 성장률 YoY", percent(metrics.revenueGrowthYoY), "주요", "성장 프리미엄을 정당화할 핵심 지표입니다."),
        metric("영업이익률", percent(metrics.operatingMargin), "주요", "성장이 실제 수익으로 전환되는지 봅니다."),
        metric("Forward PER", ratio(metrics.forwardPer ?? null), "보조", "예상 이익 기준 가격 부담을 확인합니다."),
        metric("PSR", ratio(metrics.psr), "보조", "이익 변동이 큰 기업의 매출 대비 가격 부담을 봅니다."),
        metric("FCF Yield", percent(metrics.fcfYield), "주요", "성장이 현금으로 남는지 확인합니다.")
      ],
      cautions: ["고성장 기업은 PER만 낮거나 높다는 이유로 단정하면 오해가 생길 수 있습니다."]
    };
  }

  if (
    includesAny(context, [
      "semiconductor",
      "chip",
      "hardware",
      "electronic",
      "consumer electronics",
      "technology hardware",
      "반도체",
      "하드웨어",
      "전자"
    ])
  ) {
    return {
      category: "반도체/하드웨어",
      model: "이익 배수 + 마진 + 사이클",
      tone: "cyclical",
      reason:
        "반도체와 하드웨어는 기술 경쟁력뿐 아니라 업황 사이클의 영향을 크게 받습니다. PER을 보되 성장률, 마진, 현금흐름이 함께 버티는지 확인해야 합니다.",
      primaryMethods: ["Trailing PER와 Forward PER를 분리해 이익 대비 가격 부담 확인", "매출 성장률과 영업이익률로 업황과 경쟁력 확인", "FCF로 투자 사이클 이후 남는 현금 확인"],
      supportingMethods: ["PSR은 고성장 구간의 보조 지표로 활용", "PBR은 기술·무형자산 가치가 커 단독 판단 지표로 부적합"],
      metricFocus: [
        metric("Trailing PER", ratio(metrics.per), "주요", "최근 확정 이익 대비 시장 가격 부담을 봅니다."),
        metric("Forward PER", ratio(metrics.forwardPer ?? null), "보조", "향후 예상 이익이 가격 부담을 얼마나 낮추는지 봅니다."),
        metric("매출 성장률 YoY", percent(metrics.revenueGrowthYoY), "주요", "업황과 제품 수요가 확장 중인지 봅니다."),
        metric("영업이익률", percent(metrics.operatingMargin), "주요", "가격 경쟁력과 원가 구조를 함께 보여줍니다."),
        metric("FCF Yield", percent(metrics.fcfYield), "보조", "설비투자 이후에도 현금이 남는지 확인합니다.")
      ],
      cautions: ["호황기 이익으로 계산한 PER은 싸 보일 수 있고, 불황기 PER은 과도하게 비싸 보일 수 있습니다."]
    };
  }

  if (
    includesAny(context, [
      "energy",
      "oil",
      "gas",
      "materials",
      "mining",
      "steel",
      "chemical",
      "commodity",
      "에너지",
      "석유",
      "가스",
      "소재",
      "광산",
      "철강",
      "화학"
    ])
  ) {
    return {
      category: "에너지/소재/경기민감",
      model: "중간 사이클 현금흐름 + 재무 안정성",
      tone: "cyclical",
      reason:
        "원자재와 경기민감 업종은 상품 가격과 경기 사이클에 따라 이익이 크게 움직입니다. 특정 한 해의 PER보다 중간 사이클 수익성과 현금흐름을 함께 봐야 합니다.",
      primaryMethods: ["영업이익률로 현재 사이클의 수익성 확인", "FCF와 부채로 하락 사이클 버틸 여력 확인", "Trailing PER와 Forward PER는 중간 사이클 이익 기준으로 해석"],
      supportingMethods: ["EV/EBITDA와 P/CF는 추가 데이터 연동 시 보강", "원자재 가격, 환율, 설비투자 사이클 확인"],
      metricFocus: [
        metric("영업이익률", percent(metrics.operatingMargin), "주요", "현재 업황에서 이익률이 얼마나 버티는지 봅니다."),
        metric("FCF", compactNumber(metrics.freeCashFlow, currency), "주요", "투자 지출 이후 실제 남는 현금을 봅니다."),
        metric("부채비율", ratio(metrics.debtToEquity), "주요", "하락 사이클에서 버틸 재무 여력을 봅니다."),
        metric("Trailing PER", ratio(metrics.per), "보조", "사이클 고점·저점의 왜곡을 감안해 보조적으로 봅니다."),
        metric("Forward PER", ratio(metrics.forwardPer ?? null), "보조", "예상 이익이 반영된 가격 부담을 확인합니다.")
      ],
      cautions: ["경기민감 업종은 좋아 보이는 지표가 사이클 고점 효과인지 반드시 구분해야 합니다."]
    };
  }

  if (
    includesAny(context, [
      "biotechnology",
      "pharmaceutical",
      "drug",
      "healthcare",
      "medical",
      "바이오",
      "제약",
      "헬스케어",
      "의료"
    ])
  ) {
    return {
      category: "헬스케어/바이오",
      model: "성장 단계 + 손익 전환 + 현금 여력",
      tone: "growth",
      reason:
        "헬스케어와 바이오는 제품 승인, 특허, 연구개발 단계에 따라 이익이 크게 달라집니다. 이미 이익이 나는 기업과 적자 성장 기업을 같은 PER 기준으로 보기 어렵습니다.",
      primaryMethods: ["매출 성장률로 제품 침투 속도 확인", "영업이익률로 상업화 단계 확인", "FCF로 연구개발 지속 여력 확인"],
      supportingMethods: ["Trailing PER와 Forward PER는 흑자 안정 기업에 더 적합", "파이프라인, 특허 만료, 승인 일정은 정성 분석 필요"],
      metricFocus: [
        metric("매출 성장률 YoY", percent(metrics.revenueGrowthYoY), "주요", "제품 매출이 커지고 있는지 봅니다."),
        metric("영업이익률", percent(metrics.operatingMargin), "주요", "연구개발 이후 수익화 단계인지 봅니다."),
        metric("FCF", compactNumber(metrics.freeCashFlow, currency), "주요", "현금 소진 위험을 확인합니다."),
        metric("Trailing PER", ratio(metrics.per), "보조", "확정 이익이 안정적인 기업에 한해 의미가 커집니다."),
        metric("Forward PER", ratio(metrics.forwardPer ?? null), "보조", "향후 이익 전망 기준 가격 부담을 봅니다.")
      ],
      cautions: ["임상·승인 이벤트는 재무지표만으로 반영하기 어렵습니다."]
    };
  }

  if (
    includesAny(context, [
      "industrial",
      "machinery",
      "aerospace",
      "capital goods",
      "manufacturing",
      "산업재",
      "기계",
      "제조",
      "항공"
    ])
  ) {
    return {
      category: "산업재/제조",
      model: "수익성 + 현금흐름 + 재무 안정성",
      tone: "balanced",
      reason:
        "산업재와 제조업은 경기와 투자 사이클의 영향을 받지만, 장기적으로는 마진, 현금흐름, 재무 안정성이 가격 부담보다 더 먼저 무너지는 경우가 많습니다.",
      primaryMethods: ["영업이익률로 본업 경쟁력 확인", "FCF로 운전자본과 투자 부담 확인", "부채와 이자보상배율로 하락기 방어력 확인"],
      supportingMethods: ["PER과 PBR은 업황에 따른 이익 변동을 감안해 해석", "수주잔고와 가동률은 추가 데이터로 보강 필요"],
      metricFocus: [
        metric("영업이익률", percent(metrics.operatingMargin), "주요", "본업에서 이익을 안정적으로 남기는지 봅니다."),
        metric("FCF", compactNumber(metrics.freeCashFlow, currency), "주요", "투자와 운전자본 이후 남는 현금을 봅니다."),
        metric("부채비율", ratio(metrics.debtToEquity), "주요", "경기 하락기 재무 부담을 확인합니다."),
        metric("Trailing PER", ratio(metrics.per), "보조", "이익 변동성을 감안해 보조적으로 봅니다."),
        metric("Forward PER", ratio(metrics.forwardPer ?? null), "보조", "예상 이익 기준 가격 부담을 확인합니다.")
      ],
      cautions: ["수주 산업은 현재 이익보다 수주잔고와 납품 사이클이 더 중요할 수 있습니다."]
    };
  }

  return {
    category: "일반 기업",
    model: "PER + 성장성 + 현금흐름 균형",
    tone: "balanced",
    reason:
      "명확한 업종 특화 기준이 없을 때는 이익 대비 가격, 성장성, 현금흐름, 재무 안정성을 균형 있게 봅니다. 한 지표만으로 좋고 나쁨을 판단하지 않습니다.",
    primaryMethods: ["Trailing PER와 Forward PER로 이익 대비 가격 부담 확인", "매출 성장률과 영업이익률로 사업의 질 확인", "FCF와 부채로 지속 가능성 확인"],
    supportingMethods: ["PBR과 PSR은 업종 특성에 따라 보조적으로 해석", "동종업계 평균과 비교하면 판단 신뢰도가 높아짐"],
    metricFocus: [
      metric("Trailing PER", ratio(metrics.per), "주요", "최근 확정 이익 대비 가격 부담을 봅니다."),
      metric("Forward PER", ratio(metrics.forwardPer ?? null), "보조", "향후 예상 이익 대비 가격 부담을 봅니다."),
      metric("매출 성장률 YoY", percent(metrics.revenueGrowthYoY), "주요", "사업이 성장 중인지 확인합니다."),
      metric("FCF Yield", percent(metrics.fcfYield), "주요", "시가총액 대비 현금흐름 매력을 봅니다."),
      metric("부채비율", ratio(metrics.debtToEquity), "보조", "재무 부담이 과도한지 확인합니다.")
    ],
    cautions: ["다음 단계에서는 동종업계 비교를 활용해 현재 기준을 더 정교하게 만들 수 있습니다."]
  };
};
