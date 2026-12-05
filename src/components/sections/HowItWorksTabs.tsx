"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { journeys, type JourneyKey } from "@/lib/journeys";

export function HowItWorksTabs() {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<JourneyKey>("people");
  const id = useId();
  const keys = Object.keys(journeys) as JourneyKey[];

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = keys[(keys.indexOf(tab) + (e.key === "ArrowRight" ? 1 : keys.length - 1)) % keys.length];
    setTab(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Audience" className="inline-flex rounded-full border border-line p-1" onKeyDown={onKey}>
        {keys.map((k) => (
          <button
            key={k}
            id={`${id}-tab-${k}`}
            role="tab"
            type="button"
            aria-selected={tab === k}
            aria-controls={`${id}-panel`}
            tabIndex={tab === k ? 0 : -1}
            onClick={() => setTab(k)}
            className={`relative rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${tab === k ? "text-volt-ink" : "text-fg-muted hover:text-fg"}`}
          >
            {tab === k && (
              <motion.span layoutId={`${id}-pill`} className="absolute inset-0 -z-10 rounded-full bg-volt-fill"
                transition={{ type: "spring", stiffness: 380, damping: 32 }} />
            )}
            {journeys[k].label}
          </button>
        ))}
      </div>

      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab}`} className="mt-10">
        <AnimatePresence mode="wait">
          <motion.ol
            key={tab}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            initial="hidden"
            animate="show"
            exit="exit"
            variants={{ show: { transition: { staggerChildren: reduce ? 0 : 0.07 } } }}
          >
            {journeys[tab].steps.map((s, i) => (
              <motion.li
                key={s.title}
                variants={{
                  hidden: reduce ? {} : { opacity: 0, y: 24 },
                  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } },
                  exit: reduce ? {} : { opacity: 0, y: -10, transition: { duration: 0.18 } },
                }}
                className="glass edge group relative flex min-h-64 flex-col rounded-card p-6 transition-colors hover:bg-bg-raised"
              >
                <span className="font-display text-5xl font-bold text-fg/10 transition-colors duration-500 group-hover:text-volt/60">
                  0{i + 1}
                </span>
                <h3 className="mt-auto text-xl font-bold tracking-tight">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-fg-muted">{s.body}</p>
              </motion.li>
            ))}
          </motion.ol>
        </AnimatePresence>
      </div>
    </div>
  );
}
