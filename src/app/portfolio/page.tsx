import type { Metadata } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { PortfolioHoldingsManager } from "@/components/PortfolioHoldingsManager";

export const metadata: Metadata = {
  title: "내 포트폴리오 | 종목 건강진단",
  description: "보유 종목, 수량, 평균 매수가를 등록하고 관리합니다."
};

export default function PortfolioPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-sm font-bold text-slate-600 transition hover:text-blue-700">
          ← 검색으로 돌아가기
        </Link>
        <Link
          href="/"
          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          종목 검색
        </Link>
      </div>

      <section className="rounded-lg border border-line bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold uppercase tracking-normal text-slate-600">
                Portfolio
              </span>
              <span className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800">
                직접 입력
              </span>
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-normal text-ink sm:text-4xl">내 포트폴리오</h1>
            <p className="mt-3 max-w-2xl text-base font-semibold leading-7 text-slate-600">
              보유 종목의 수량, 평균 매수가, 통화, 메모를 등록합니다. 다음 단계에서 현재가와 진단 점수를 연결해 비중과 위험도를 계산할 수 있습니다.
            </p>
          </div>
        </div>
      </section>

      <PortfolioHoldingsManager />

      <Disclaimer />
    </main>
  );
}
