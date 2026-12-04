export function FormSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 w-24 rounded bg-fg/10" />
          <div className="h-12 rounded-[0.9rem] bg-fg/[0.06]" />
        </div>
      ))}
      <div className="h-12 w-40 rounded-full bg-fg/10" />
    </div>
  );
}
