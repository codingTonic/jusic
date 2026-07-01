export default function StockLoading() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
      <div className="h-6 w-40 animate-pulse rounded-md bg-slate-200" />
      <div className="h-52 animate-pulse rounded-lg bg-white shadow-card" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-40 animate-pulse rounded-lg bg-white shadow-card" />
        <div className="h-40 animate-pulse rounded-lg bg-white shadow-card" />
      </div>
      <div className="h-96 animate-pulse rounded-lg bg-white shadow-card" />
    </main>
  );
}
