"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { useState } from "react";
import type { Plan } from "@/lib/pricing";

export function PricingTable({ plans }: { plans: Plan[] }) {
  const [yearly, setYearly] = useState(false);
  const reduce = useReducedMotion();

  return (
    <div>
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-full border border-line p-1">
          {[false, true].map((y) => (
            <button
              key={String(y)}
              type="button"
              role="radio"
              aria-checked={yearly === y}
              onClick={() => setYearly(y)}
              className={`relative rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${yearly === y ? "text-volt-ink" : "text-fg-muted hover:text-fg"}`}
            >
              {yearly === y && (
                <motion.span layoutId="billing-pill" className="absolute inset-0 -z-10 rounded-full bg-volt-fill" transition={{ type: "spring", stiffness: 380, damping: 32 }} />
              )}
              {y ? "Yearly · save ~20%" : "Monthly"}
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => {
          const price = yearly ? p.yearly : p.monthly;
          return (
            <li
              key={p.id}
              className={`relative flex flex-col rounded-panel p-7 ${p.featured ? "bg-volt/[0.08] shadow-[0_0_0_1px_var(--volt),0_30px_80px_-40px_var(--volt)]" : "glass edge"}`}
            >
              {p.featured && (
                <span className="absolute -top-3 left-7 rounded-full bg-volt-fill px-3 py-1 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-volt-ink">
                  Most useful
                </span>
              )}
              <h2 className="text-xl font-bold">{p.name}</h2>
              <p className="mt-2 min-h-12 text-sm text-fg-muted">{p.audience}</p>
              <div className="mt-6 flex h-14 items-end gap-1.5">
                {price === null ? (
                  <span className="font-display text-4xl font-bold">Custom</span>
                ) : (
                  <>
                    <span className="font-display text-5xl font-bold tabular-nums">
                      $
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={price}
                          className="inline-block"
                          initial={reduce ? false : { y: 18, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={reduce ? undefined : { y: -18, opacity: 0 }}
                          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                        >
                          {price}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                    <span className="pb-1.5 text-sm text-fg-muted">
                      {price === 0 ? "forever" : `/ month${p.unit ? ` ${p.unit}` : ""}`}
                    </span>
                  </>
                )}
              </div>
              <Link
                href={p.cta.href}
                className={`mt-7 inline-flex justify-center rounded-full px-5 py-3 text-sm font-semibold transition-all ${p.featured ? "bg-volt-fill text-volt-ink hover:shadow-[0_10px_30px_-8px_var(--volt)]" : "border border-line-strong hover:border-fg/60"}`}
              >
                {p.cta.label}
              </Link>
              <ul className="mt-7 space-y-3 border-t border-line pt-6">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3 text-sm text-fg-muted">
                    <Check className="mt-0.5 size-4 shrink-0 text-volt-bright" aria-hidden /> {f}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
