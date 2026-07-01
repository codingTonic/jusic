interface SignalListProps {
  title: string;
  signals: string[];
  tone: "positive" | "risk";
}

export function SignalList({ title, signals, tone }: SignalListProps) {
  const styles =
    tone === "positive"
      ? {
          section: "border-teal-200 bg-white",
          header: "text-teal-950",
          badge: "border-teal-200 bg-teal-50 text-teal-800",
          marker: "bg-teal-600",
          item: "border-slate-100 bg-white text-slate-700"
        }
      : {
          section: "border-red-200 bg-white",
          header: "text-red-950",
          badge: "border-red-200 bg-red-50 text-red-800",
          marker: "bg-red-600",
          item: "border-slate-100 bg-white text-slate-700"
        };

  return (
    <section className={`overflow-hidden rounded-lg border shadow-card ${styles.section}`}>
      <div className={`flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 ${styles.header}`}>
        <div>
          <p className="text-xs font-bold uppercase tracking-normal opacity-70">{tone === "positive" ? "Strengths" : "Risk Watch"}</p>
          <h2 className="mt-1 text-base font-bold">{title}</h2>
        </div>
        <span className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-bold ${styles.badge}`}>{signals.length}건</span>
      </div>
      <ul className="grid gap-2 p-4 sm:p-5">
        {signals.map((signal, index) => (
          <li key={`${signal}-${index}`} className={`flex gap-3 rounded-md border p-3 text-sm leading-6 ${styles.item}`}>
            <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${styles.marker}`} aria-hidden="true" />
            <span>{signal}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
