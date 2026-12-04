import Link from "next/link";

export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: { href: string; label: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`glass edge rounded-panel p-6 ${className}`}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        {action && (
          <Link href={action.href} className="text-sm text-volt-bright underline-offset-4 hover:underline">
            {action.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Honest placeholder for features from later phases: says what and when, invents nothing. */
export function ComingPanel({ title, phase, body }: { title: string; phase: number; body: string }) {
  return (
    <section className="rounded-panel border border-dashed border-line-strong p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-fg-faint">Phase {phase}</span>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-fg-muted">{body}</p>
    </section>
  );
}

export function DashHeader({ title, intro, children }: { title: string; intro?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl text-fg-muted">{intro}</p>}
      </div>
      {children}
    </div>
  );
}

export function StatusPill({ status }: { status: "draft" | "published" }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] ${
        status === "published" ? "bg-ev-verified/15 text-ev-verified" : "bg-fg/[0.07] text-fg-muted"
      }`}
    >
      {status}
    </span>
  );
}

