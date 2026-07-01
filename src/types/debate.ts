export type DebateSource = "gemini" | "rule-based-fallback";
export type DebateArgumentStrength = "low" | "medium" | "high";

export interface DebateArgument {
  point: string;
  evidence?: string;
  relatedMetric?: string;
  strength: DebateArgumentStrength;
}

export interface DebateAnalysis {
  ticker: string;
  companyName?: string;
  source: DebateSource;
  generatedAt: string;
  userThesis?: string | null;
  coreDebate: {
    title: string;
    summary: string;
  };
  prosecutor: {
    title: string;
    thesis: string;
    arguments: DebateArgument[];
  };
  defense: {
    title: string;
    thesis: string;
    arguments: DebateArgument[];
  };
  judge: {
    title: string;
    neutralSummary: string;
    whatIsSupportedByData: string[];
    whatIsUncertain: string[];
    finalNote: string;
  };
  keyDisagreements: {
    issue: string;
    bullView: string;
    bearView: string;
    dataToWatch: string;
  }[];
  dataNeeded: {
    metric: string;
    reason: string;
    positiveSignal: string;
    negativeSignal: string;
  }[];
  limitations: string[];
  disclaimer: string;
}
