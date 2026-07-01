import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-start justify-center px-4">
      <div className="rounded-lg border border-line bg-white p-6 shadow-card">
        <p className="text-sm font-semibold text-red-700">데이터 없음</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">요청한 종목을 찾을 수 없습니다.</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          올바른 야후 파이낸스 심볼(예: AAPL, 005930.KS) 또는 기업명(예: Samsung, Tesla)을 입력했는지 확인해 주세요.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex rounded-md bg-slate-950 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-800"
        >
          검색으로 돌아가기
        </Link>
      </div>
    </main>
  );
}
