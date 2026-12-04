export function DashSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-6">
      <div className="h-12 w-72 animate-pulse rounded-xl bg-fg/[0.06]" />
      <div className="grid gap-5 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-48 animate-pulse rounded-panel bg-fg/[0.04]" />
        ))}
      </div>
    </div>
  );
}
