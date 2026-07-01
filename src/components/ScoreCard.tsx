interface ScoreCardProps {
  label: string;
  score: number;
  description?: string;
  mode?: "attractiveness" | "risk" | "neutral";
  size?: "default" | "compact";
}

const getTone = (score: number, mode: ScoreCardProps["mode"]) => {
  if (mode === "risk") {
    if (score >= 75) {
      return {
        bar: "bg-red-600",
        hex: "#dc2626",
        bg: "bg-red-50/70",
        border: "border-red-200",
        text: "text-red-700",
        status: "높음"
      };
    }
    if (score >= 50) {
      return {
        bar: "bg-amber-500",
        hex: "#f59e0b",
        bg: "bg-amber-50/70",
        border: "border-amber-200",
        text: "text-amber-700",
        status: "보통"
      };
    }
    return {
      bar: "bg-teal-600",
      hex: "#0f766e",
      bg: "bg-teal-50/70",
      border: "border-teal-200",
      text: "text-teal-700",
      status: "낮음"
    };
  }

  if (score >= 75) {
    return {
      bar: "bg-teal-600",
      hex: "#0f766e",
      bg: "bg-teal-50/70",
      border: "border-teal-200",
      text: "text-teal-700",
      status: "강함"
    };
  }
  if (score >= 50) {
    return {
      bar: "bg-blue-600",
      hex: "#2563eb",
      bg: "bg-blue-50/70",
      border: "border-blue-200",
      text: "text-blue-700",
      status: "보통"
    };
  }
  if (score >= 35) {
    return {
      bar: "bg-amber-500",
      hex: "#f59e0b",
      bg: "bg-amber-50/70",
      border: "border-amber-200",
      text: "text-amber-700",
      status: "약함"
    };
  }
  return {
    bar: "bg-red-600",
    hex: "#dc2626",
    bg: "bg-red-50/70",
    border: "border-red-200",
    text: "text-red-700",
    status: "취약"
  };
};

export function ScoreCard({ label, score, description, mode = "neutral", size = "default" }: ScoreCardProps) {
  const tone = getTone(score, mode);
  const isCompact = size === "compact";

  return (
    <section
      className={`relative overflow-hidden rounded-lg border border-line bg-white shadow-card ${
        isCompact ? "p-4" : "p-5 sm:p-6"
      }`}
    >
      <div className={`absolute inset-x-0 top-0 h-1 ${tone.bar}`} />
      <div className={`flex items-start justify-between ${isCompact ? "gap-3" : "gap-5"}`}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={`font-semibold text-ink ${isCompact ? "text-sm" : "text-base"}`}>{label}</h3>
            <span className={`rounded-md border px-2 py-0.5 text-xs font-bold ${tone.bg} ${tone.border} ${tone.text}`}>
              {tone.status}
            </span>
          </div>
          {description ? (
            <p className={`mt-2 text-slate-600 ${isCompact ? "min-h-10 text-xs leading-5" : "min-h-11 text-sm leading-6"}`}>
              {description}
            </p>
          ) : null}
        </div>
        <div
          className={`grid shrink-0 place-items-center rounded-full p-1 ${
            isCompact ? "h-16 w-16" : "h-20 w-20"
          }`}
          style={{ background: `conic-gradient(${tone.hex} ${score * 3.6}deg, #e2e8f0 0deg)` }}
          aria-hidden="true"
        >
          <div className="grid h-full w-full place-items-center rounded-full border border-white bg-white">
            <div className="text-center">
              <div className={`font-bold tabular-nums text-ink ${isCompact ? "text-lg" : "text-2xl"}`}>{score}</div>
              <div className="text-[10px] font-semibold leading-none text-muted">/100</div>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">
          <span>{mode === "risk" ? "위험 노출" : "점수 수준"}</span>
          <span className="tabular-nums">{score}%</span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200/70"
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={score}
        >
          <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${score}%` }} />
        </div>
      </div>
    </section>
  );
}
