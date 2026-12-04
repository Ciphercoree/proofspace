export function AuthHeading({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-9">
      <p className="kicker">{kicker}</p>
      <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
      {children && <div className="mt-4 text-fg-muted">{children}</div>}
    </div>
  );
}
