export default function Loading() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-10 w-60 animate-pulse rounded-md bg-slate-200" />
      <div className="h-28 animate-pulse rounded-lg bg-white shadow-card" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-48 animate-pulse rounded-lg bg-white shadow-card" />
        ))}
      </div>
    </main>
  );
}
