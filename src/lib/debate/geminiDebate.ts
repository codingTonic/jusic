import { GoogleGenerativeAI, SchemaType, type Schema } from "@google/generative-ai";
import { buildDebatePrompt, buildDebateSystemInstruction, type DebatePromptInput } from "@/lib/debate/buildDebatePrompt";
import { DEBATE_DISCLAIMER } from "@/lib/debate/ruleBasedDebate";
import type { DebateAnalysis, DebateArgument } from "@/types/debate";

const apiKey = process.env.GEMINI_API_KEY;

const prohibitedPhrases = [
  "매수 추천",
  "매도 추천",
  "보유 추천",
  "지금 사",
  "지금 팔",
  "목표주가",
  "확실한 상승",
  "확실한 하락",
  "반드시 상승",
  "반드시 하락"
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const stringOrFallback = (value: unknown, fallback: string) =>
  typeof value === "string" && value.trim() ? value.trim() : fallback;

function stringList(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim());
  return items.length > 0 ? items.slice(0, 6) : fallback;
}

function normalizeStrength(value: unknown): DebateArgument["strength"] {
  return value === "high" || value === "medium" || value === "low" ? value : "medium";
}

function normalizeArguments(value: unknown): DebateArgument[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item): DebateArgument | null => {
      if (!isRecord(item)) return null;
      const point = stringOrFallback(item.point, "");
      if (!point) return null;

      return {
        point,
        evidence: typeof item.evidence === "string" && item.evidence.trim() ? item.evidence.trim() : undefined,
        relatedMetric: typeof item.relatedMetric === "string" && item.relatedMetric.trim() ? item.relatedMetric.trim() : undefined,
        strength: normalizeStrength(item.strength)
      };
    })
    .filter((item): item is DebateArgument => item !== null)
    .slice(0, 5);
}

function containsProhibitedText(value: unknown): boolean {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return prohibitedPhrases.some((phrase) => text.includes(phrase));
}

function normalizeDebateAnalysis(value: unknown): DebateAnalysis | null {
  if (!isRecord(value) || containsProhibitedText(value)) {
    return null;
  }

  const coreDebate = isRecord(value.coreDebate) ? value.coreDebate : {};
  const prosecutor = isRecord(value.prosecutor) ? value.prosecutor : {};
  const defense = isRecord(value.defense) ? value.defense : {};
  const judge = isRecord(value.judge) ? value.judge : {};
  const prosecutorArguments = normalizeArguments(prosecutor.arguments);
  const defenseArguments = normalizeArguments(defense.arguments);

  if (prosecutorArguments.length < 3 || defenseArguments.length < 3) {
    return null;
  }

  const keyDisagreements = Array.isArray(value.keyDisagreements)
    ? value.keyDisagreements
        .map((item) => {
          if (!isRecord(item)) return null;
          return {
            issue: stringOrFallback(item.issue, "핵심 쟁점"),
            bullView: stringOrFallback(item.bullView, "강점이 유지되는지 확인해야 합니다."),
            bearView: stringOrFallback(item.bearView, "위험 신호가 커지는지 확인해야 합니다."),
            dataToWatch: stringOrFallback(item.dataToWatch, "다음 실적 지표")
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .slice(0, 5)
    : [];
  const dataNeeded = Array.isArray(value.dataNeeded)
    ? value.dataNeeded
        .map((item) => {
          if (!isRecord(item)) return null;
          return {
            metric: stringOrFallback(item.metric, "확인 지표"),
            reason: stringOrFallback(item.reason, "판단의 근거를 보강하기 위해 필요합니다."),
            positiveSignal: stringOrFallback(item.positiveSignal, "개선 또는 안정적 유지"),
            negativeSignal: stringOrFallback(item.negativeSignal, "악화 또는 둔화")
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .slice(0, 6)
    : [];

  if (keyDisagreements.length === 0 || dataNeeded.length === 0) {
    return null;
  }

  return {
    ticker: stringOrFallback(value.ticker, ""),
    companyName: typeof value.companyName === "string" ? value.companyName : undefined,
    source: "gemini",
    generatedAt: stringOrFallback(value.generatedAt, new Date().toISOString()),
    userThesis: typeof value.userThesis === "string" && value.userThesis.trim() ? value.userThesis.trim() : null,
    coreDebate: {
      title: stringOrFallback(coreDebate.title, "핵심 논쟁 요약"),
      summary: stringOrFallback(coreDebate.summary, "핵심 쟁점을 재무 데이터 기준으로 정리했습니다.")
    },
    prosecutor: {
      title: stringOrFallback(prosecutor.title, "검사 측 주장 · Bear Case"),
      thesis: stringOrFallback(prosecutor.thesis, "위험 요인을 먼저 검증해야 합니다."),
      arguments: prosecutorArguments
    },
    defense: {
      title: stringOrFallback(defense.title, "변호인 측 주장 · Bull Case"),
      thesis: stringOrFallback(defense.thesis, "강점 요인이 유지되는지 확인해야 합니다."),
      arguments: defenseArguments
    },
    judge: {
      title: stringOrFallback(judge.title, "판사 의견 · Neutral Judge"),
      neutralSummary: stringOrFallback(judge.neutralSummary, "양쪽 주장은 추가 확인이 필요합니다."),
      whatIsSupportedByData: stringList(judge.whatIsSupportedByData, ["제공된 재무지표와 점수는 확인 가능합니다."]),
      whatIsUncertain: stringList(judge.whatIsUncertain, ["제공되지 않은 미래 전망은 판단할 수 없습니다."]),
      finalNote: stringOrFallback(judge.finalNote, "판단 전 성장 지속성과 밸류에이션 정당화를 확인해야 합니다.")
    },
    keyDisagreements,
    dataNeeded,
    limitations: stringList(value.limitations, ["제공된 요약 데이터만 사용했습니다."]),
    disclaimer: DEBATE_DISCLAIMER
  };
}

const debateResponseSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    ticker: { type: SchemaType.STRING },
    companyName: { type: SchemaType.STRING },
    source: { type: SchemaType.STRING },
    generatedAt: { type: SchemaType.STRING },
    userThesis: { type: SchemaType.STRING },
    coreDebate: {
      type: SchemaType.OBJECT,
      properties: {
        title: { type: SchemaType.STRING },
        summary: { type: SchemaType.STRING }
      },
      required: ["title", "summary"]
    },
    prosecutor: {
      type: SchemaType.OBJECT,
      properties: {
        title: { type: SchemaType.STRING },
        thesis: { type: SchemaType.STRING },
        arguments: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              point: { type: SchemaType.STRING },
              evidence: { type: SchemaType.STRING },
              relatedMetric: { type: SchemaType.STRING },
              strength: { type: SchemaType.STRING }
            },
            required: ["point", "strength"]
          }
        }
      },
      required: ["title", "thesis", "arguments"]
    },
    defense: {
      type: SchemaType.OBJECT,
      properties: {
        title: { type: SchemaType.STRING },
        thesis: { type: SchemaType.STRING },
        arguments: {
          type: SchemaType.ARRAY,
          items: {
            type: SchemaType.OBJECT,
            properties: {
              point: { type: SchemaType.STRING },
              evidence: { type: SchemaType.STRING },
              relatedMetric: { type: SchemaType.STRING },
              strength: { type: SchemaType.STRING }
            },
            required: ["point", "strength"]
          }
        }
      },
      required: ["title", "thesis", "arguments"]
    },
    judge: {
      type: SchemaType.OBJECT,
      properties: {
        title: { type: SchemaType.STRING },
        neutralSummary: { type: SchemaType.STRING },
        whatIsSupportedByData: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
        whatIsUncertain: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
        finalNote: { type: SchemaType.STRING }
      },
      required: ["title", "neutralSummary", "whatIsSupportedByData", "whatIsUncertain", "finalNote"]
    },
    keyDisagreements: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          issue: { type: SchemaType.STRING },
          bullView: { type: SchemaType.STRING },
          bearView: { type: SchemaType.STRING },
          dataToWatch: { type: SchemaType.STRING }
        },
        required: ["issue", "bullView", "bearView", "dataToWatch"]
      }
    },
    dataNeeded: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          metric: { type: SchemaType.STRING },
          reason: { type: SchemaType.STRING },
          positiveSignal: { type: SchemaType.STRING },
          negativeSignal: { type: SchemaType.STRING }
        },
        required: ["metric", "reason", "positiveSignal", "negativeSignal"]
      }
    },
    limitations: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    disclaimer: { type: SchemaType.STRING }
  },
  required: [
    "ticker",
    "source",
    "generatedAt",
    "coreDebate",
    "prosecutor",
    "defense",
    "judge",
    "keyDisagreements",
    "dataNeeded",
    "limitations",
    "disclaimer"
  ]
};

export async function getGeminiDebateAnalysis(input: DebatePromptInput): Promise<DebateAnalysis | null> {
  if (!apiKey) {
    return null;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction: buildDebateSystemInstruction(),
      generationConfig: {
        temperature: 0.25,
        topP: 0.8,
        maxOutputTokens: 6000,
        responseMimeType: "application/json",
        responseSchema: debateResponseSchema
      }
    });
    const result = await model.generateContent(buildDebatePrompt(input));
    const response = await result.response;
    const parsed = JSON.parse(response.text().trim());

    return normalizeDebateAnalysis(parsed);
  } catch (error) {
    console.error("Gemini debate analysis failed:", error);
    return null;
  }
}
