"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Info, MapPin, Wifi } from "lucide-react";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { evidence, type EvidenceLevel } from "@/lib/evidence";

// Example data: a fictional opportunity and a fictional candidate.
const REQS: { skill: string; level: EvidenceLevel | null; note: string }[] = [
  { skill: "React", level: "ai", note: "Realtime whiteboard · assessed 10/16" },
  { skill: "TypeScript", level: "ai", note: "Realtime whiteboard · assessed 3/4" },
  { skill: "Git", level: "verified", note: "Repository ownership confirmed" },
  { skill: "Testing", level: null, note: "No evidence yet" },
];

export function OpportunityMatch() {
  const reduce = useReducedMotion();
  const met = REQS.filter((r) => r.level).length;

  return (
    <div className="glass edge relative rounded-panel p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-fg-faint">Internship · 6 months</p>
          <h3 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Junior frontend developer</h3>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
            <span className="inline-flex items-center gap-1.5"><Wifi className="size-3.5" aria-hidden /> Remote</span>
            <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden /> UTC+0 to UTC+8</span>
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-5xl font-bold">
            {met}<span className="text-fg-faint">/{REQS.length}</span>
          </p>
          <p className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-fg-faint">skills with evidence</p>
        </div>
      </div>

      <ul className="mt-8 space-y-2.5">
        {REQS.map((r, i) => (
          <motion.li
            key={r.skill}
            initial={reduce ? false : { opacity: 0, x: -14 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 + i * 0.08, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={`flex items-center gap-4 rounded-xl border px-4 py-3 ${r.level ? "border-line bg-fg/[0.03]" : "border-dashed border-warn/50"}`}
          >
            {r.level ? <EvidenceDot level={r.level} /> : <span className="size-2.5 rounded-full border border-warn" aria-hidden />}
            <span className="font-semibold">{r.skill}</span>
            <span className="ml-auto text-right text-xs text-fg-muted sm:text-sm">
              {r.level ? `${evidence[r.level].label} · ` : ""}
              {r.note}
            </span>
          </motion.li>
        ))}
      </ul>

      <div className="mt-6 rounded-xl bg-fg/[0.04] p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold"><Info className="size-4 text-volt-bright" aria-hidden /> Why this match</p>
        <p className="mt-2 leading-relaxed text-fg-muted">
          Three of the four required skills have evidence behind them. Testing is the gap.{" "}
          <span className="text-fg">Suggested next step:</span> add integration tests to the whiteboard project and resubmit it for assessment.
        </p>
      </div>

      <p className="mt-5 flex items-center justify-between font-mono text-[0.62rem] uppercase tracking-[0.14em] text-fg-faint">
        <span>Example opportunity · fictional data</span>
        <ArrowRight className="size-3.5" aria-hidden />
      </p>
    </div>
  );
}
