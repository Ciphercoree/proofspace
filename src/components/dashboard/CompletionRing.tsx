"use client";

import { motion, useReducedMotion } from "motion/react";

export function CompletionRing({ percent }: { percent: number }) {
  const reduce = useReducedMotion();
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-28 shrink-0" role="img" aria-label={`Profile ${percent}% complete`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line-strong)" strokeWidth="7" />
        <motion.circle
          cx="50" cy="50" r={r} fill="none" stroke="var(--volt)" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={c}
          initial={reduce ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - percent / 100) }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-2xl font-bold">{percent}%</span>
    </div>
  );
}
