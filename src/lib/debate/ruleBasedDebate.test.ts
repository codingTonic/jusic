import { describe, expect, it } from "vitest";
import { buildDebatePromptPayload } from "@/lib/debate/buildDebatePrompt";
import { buildRuleBasedDebateAnalysis } from "@/lib/debate/ruleBasedDebate";
import { getStockDetail } from "@/lib/stockService";

describe("investment debate court", () => {
  it("builds a complete rule-based fallback debate", async () => {
    const result = await getStockDetail("META");

    expect(result).not.toBeNull();

    const debate = buildRuleBasedDebateAnalysis({
      stock: result!.stock,
      scoring: result!.scoring,
      userThesis: "AI 광고 효율 개선으로 장기 성장이 가능하다고 본다."
    });

    expect(debate.source).toBe("rule-based-fallback");
    expect(debate.ticker).toBe("META");
    expect(debate.userThesis).toContain("AI 광고");
    expect(debate.prosecutor.arguments.length).toBeGreaterThanOrEqual(3);
    expect(debate.defense.arguments.length).toBeGreaterThanOrEqual(3);
    expect(debate.keyDisagreements.length).toBeGreaterThanOrEqual(3);
    expect(debate.dataNeeded.length).toBeGreaterThanOrEqual(3);
    expect(debate.disclaimer).toContain("매수·매도·보유를 권유하지 않습니다");
  });

  it("keeps Gemini prompt payload focused on summary data", async () => {
    const result = await getStockDetail("META");

    expect(result).not.toBeNull();

    const payload = buildDebatePromptPayload({
      stock: result!.stock,
      scoring: result!.scoring,
      userThesis: null
    });

    expect(payload).toHaveProperty("metrics.trailingPE");
    expect(payload).toHaveProperty("scoring.attractiveness");
    expect(payload).toHaveProperty("riskSignals");
    expect(payload).not.toHaveProperty("historical");
  });
});
