"use client";

import { FormEvent, useId, useState } from "react";
import { useRouter } from "next/navigation";

const examples = ["삼성", "LG전자", "NVDA", "005930"];
const searchPlaceholder = "종목을 입력하세요. 예: 삼성, LG전자, NVDA, 005930";

interface SearchResult {
  ticker: string;
  companyName: string;
  exchange?: string;
  sector?: string;
  industry?: string;
  source: "provider" | "suggestion";
}

interface StockSearchProps {
  variant?: "card" | "compact";
  showExamples?: boolean;
}

export function StockSearch({ variant = "card", showExamples = variant === "card" }: StockSearchProps) {
  const router = useRouter();
  const inputId = useId();
  const [ticker, setTicker] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchedQuery, setSearchedQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const goToTicker = (value: string) => {
    const normalized = value.trim().toUpperCase();
    if (!normalized) return;
    router.push(`/stocks/${encodeURIComponent(normalized)}`);
  };

  const closeSearchResults = () => {
    setHasSearched(false);
  };

  const searchByQuery = async (query: string) => {
    if (!query) return;

    setIsSearching(true);
    setHasSearched(true);
    setSearchedQuery(query);

    try {
      const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) {
        throw new Error("Failed to search stocks");
      }

      const data = await res.json();
      setResults(Array.isArray(data.results) ? data.results : []);
    } catch (error) {
      console.error("Stock search failed:", error);
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await searchByQuery(ticker.trim());
  };

  const searchExample = async (example: string) => {
    setTicker(example);
    await searchByQuery(example);
  };

  const isCompact = variant === "compact";

  return (
    <div className={isCompact ? "relative rounded-lg border border-line bg-white p-3 shadow-card" : "relative rounded-lg border border-line bg-white p-4 shadow-card"}>
      <form onSubmit={onSubmit} className={isCompact ? "flex flex-col gap-2 sm:flex-row" : "flex flex-col gap-3 sm:flex-row"}>
        <label className="sr-only" htmlFor={inputId}>
          종목 검색
        </label>
        <input
          id={inputId}
          value={ticker}
          onChange={(event) => setTicker(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              closeSearchResults();
            }
          }}
          placeholder={searchPlaceholder}
          className={`${isCompact ? "h-10 text-sm" : "h-12 text-base"} min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-4 font-semibold text-ink outline-none transition placeholder:font-medium placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100`}
        />
        <button
          type="submit"
          disabled={isSearching}
          className={`${isCompact ? "h-10 px-4" : "h-12 px-5"} rounded-md bg-slate-950 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-400`}
        >
          {isSearching ? "검색 중" : "종목 검색"}
        </button>
      </form>
      {hasSearched ? (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-lg border border-slate-200 bg-slate-50/95 p-3 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-normal text-slate-500">검색 결과</p>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                {isSearching ? "검색 중" : `${results.length}개 후보`}
              </p>
            </div>
            <button
              type="button"
              onClick={closeSearchResults}
              aria-label="검색 결과 닫기"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-lg font-bold leading-none text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-ink focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              ×
            </button>
          </div>
          {results.length > 0 ? (
            <div className={`${isCompact ? "max-h-64" : "max-h-72"} mt-3 space-y-2 overflow-y-auto pr-1`}>
              {results.map((result) => (
                <button
                  key={`${result.ticker}-${result.exchange ?? ""}`}
                  type="button"
                  onClick={() => goToTicker(result.ticker)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-3 text-left transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-ink">{result.ticker}</span>
                        {result.exchange ? (
                          <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-bold text-slate-500">
                            {result.exchange}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm font-semibold leading-5 text-slate-700">{result.companyName}</p>
                      <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                        {[result.sector, result.industry].filter(Boolean).join(" · ") || "상세 정보는 진단 화면에서 확인"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-bold text-blue-800">
                      선택
                    </span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3 rounded-md border border-dashed border-slate-300 bg-white px-3 py-4 text-sm font-semibold leading-6 text-slate-600">
              {isSearching ? (
                "후보를 찾는 중입니다."
              ) : (
                <>
                  <span className="font-bold text-ink">{searchedQuery}</span>와 일치하는 후보를 찾지 못했습니다. 기업명 일부나
                  야후 파이낸스 심볼로 다시 검색해 주세요.
                </>
              )}
            </div>
          )}
        </div>
      ) : null}
      {showExamples ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-normal text-slate-400">예시 종목</span>
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => searchExample(example)}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
            >
              {example}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
