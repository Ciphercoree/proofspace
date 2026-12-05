import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * An honest empty state. Used where real data will appear once people use the
 * platform, instead of filling the page with invented examples.
 */
export function EmptyState({
  icon,
  title,
  body,
  actions,
  note,
}: {
  icon: React.ReactNode;
  title: string;
  body: React.ReactNode;
  actions: { href: string; label: string; primary?: boolean }[];
  note?: string;
}) {
  return (
    <div className="glass edge relative overflow-hidden rounded-panel px-6 py-16 text-center sm:px-12 sm:py-24">
      <div aria-hidden className="dotgrid absolute inset-0 -z-10 opacity-50 [mask-image:radial-gradient(circle,#000,transparent_70%)]" />
      <div className="mx-auto grid size-16 place-items-center rounded-2xl border border-line-strong bg-bg-raised text-volt-bright">
        {icon}
      </div>
      <h2 className="mx-auto mt-8 max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      <p className="mx-auto mt-4 max-w-lg leading-relaxed text-fg-muted">{body}</p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">
        {actions.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-all ${
              a.primary ? "bg-volt-fill text-volt-ink hover:shadow-[0_10px_30px_-8px_var(--volt)]" : "border border-line-strong hover:border-fg/60"
            }`}
          >
            {a.label}
            {a.primary && <ArrowRight className="size-4" aria-hidden />}
          </Link>
        ))}
      </div>
      {note && <p className="mt-8 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-fg-faint">{note}</p>}
    </div>
  );
}
