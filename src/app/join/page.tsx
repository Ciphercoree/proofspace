import type { Metadata } from "next";
import { Suspense } from "react";
import { EarlyAccessForm } from "@/components/forms/EarlyAccessForm";
import { FormSkeleton } from "@/components/forms/FormSkeleton";
import { PageHeader } from "@/components/layout/PageHeader";
import { phases } from "@/lib/roadmap";

export const metadata: Metadata = {
  title: "Early access",
  description: "Join PROOFSPACE early access and be among the first to build a profile backed by evidence.",
};

export default function JoinPage() {
  return (
    <>
      <PageHeader
        kicker="Early access"
        lines={["Be early.", "Help shape it."]}
        intro="Accounts open in the next phase. Join the list and we’ll email you once, when you can create your profile."
      />
      <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-32 sm:px-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="glass edge rounded-panel p-6 sm:p-9">
          <Suspense fallback={<FormSkeleton />}>
            <EarlyAccessForm />
          </Suspense>
        </div>
        <aside aria-label="Build progress">
          <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Build progress</h2>
          <ol className="relative mt-6 space-y-6 border-l border-line pl-6">
            {phases.map((p) => (
              <li key={p.n} className="relative">
                <span
                  aria-hidden
                  className={`absolute -left-[1.85rem] top-1 size-3 rounded-full ${p.status === "in-progress" ? "bg-volt-fill shadow-[0_0_12px_var(--volt)]" : p.status === "built" ? "bg-ev-verified" : "border border-line-strong bg-bg"}`}
                />
                <p className="text-sm font-semibold">
                  Phase {p.n} · {p.name}
                  {p.status === "in-progress" && <span className="ml-2 text-volt-bright">now</span>}
                  {p.status === "built" && <span className="ml-2 text-ev-verified">built</span>}
                </p>
                <p className="mt-0.5 text-sm text-fg-muted">{p.items}</p>
              </li>
            ))}
          </ol>
        </aside>
      </section>
    </>
  );
}
