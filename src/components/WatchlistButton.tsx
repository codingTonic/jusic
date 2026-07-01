"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface WatchlistButtonProps {
  ticker: string;
}

const DEFAULT_TICKERS = ["META", "AAPL", "TSLA", "005930.KS", "005930"];

function isSameTicker(t1: string, t2: string): boolean {
  const norm1 = t1.trim().toUpperCase();
  const norm2 = t2.trim().toUpperCase();
  if (norm1 === norm2) return true;
  // Handle 005930 vs 005930.KS mapping
  if (
    (norm1 === "005930" || norm1 === "005930.KS") &&
    (norm2 === "005930" || norm2 === "005930.KS")
  ) {
    return true;
  }
  return false;
}

function getWatchlist(): string[] {
  if (typeof window === "undefined") return [];
  const match = document.cookie.match(/(^|;)\s*watchlist\s*=\s*([^;]+)/);
  if (!match) return [];
  try {
    return JSON.parse(decodeURIComponent(match[2]));
  } catch {
    return [];
  }
}

function setWatchlist(list: string[]) {
  if (typeof window === "undefined") return;
  document.cookie = `watchlist=${encodeURIComponent(JSON.stringify(list))}; path=/; max-age=${60 * 60 * 24 * 365}`;
}

function hasWatchlistCookie(): boolean {
  if (typeof window === "undefined") return false;
  return document.cookie.split(";").some((item) => item.trim().startsWith("watchlist="));
}

export function WatchlistButton({ ticker }: WatchlistButtonProps) {
  const router = useRouter();
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (hasWatchlistCookie()) {
      const list = getWatchlist();
      setIsInWatchlist(list.some(t => isSameTicker(t, ticker)));
    } else {
      // 쿠키가 전혀 설정되지 않은 첫 방문 상태일 때: 디폴트 종목은 활성화 상태로 간주
      setIsInWatchlist(DEFAULT_TICKERS.some(t => isSameTicker(t, ticker)));
    }
  }, [ticker]);

  const toggleWatchlist = () => {
    let list: string[];
    if (hasWatchlistCookie()) {
      list = getWatchlist();
    } else {
      // 쿠키가 최초 생성될 때는 디폴트 목록 전체를 복사하여 시작
      list = ["META", "AAPL", "TSLA", "005930.KS"];
    }

    let newList: string[];
    if (list.some(t => isSameTicker(t, ticker))) {
      newList = list.filter(t => !isSameTicker(t, ticker));
    } else {
      newList = [...list, ticker];
    }

    setWatchlist(newList);
    setIsInWatchlist(newList.some(t => isSameTicker(t, ticker)));
    router.refresh();
  };

  if (!mounted) {
    return (
      <div className="h-8 w-28 animate-pulse rounded-md bg-slate-200" />
    );
  }

  return (
    <button
      onClick={toggleWatchlist}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-bold shadow-sm transition-colors ${
        isInWatchlist
          ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
      }`}
    >
      <span className={`text-sm ${isInWatchlist ? "text-amber-500" : "text-slate-400"}`}>
        ★
      </span>
      {isInWatchlist ? "진단 대상 제외" : "진단 대상 추가"}
    </button>
  );
}
