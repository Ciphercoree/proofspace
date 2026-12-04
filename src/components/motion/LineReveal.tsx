"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Masked line-by-line headline reveal. Each line slides up from behind its own
 * clipping mask. Pass lines as an array so wrapping is under our control.
 * Screen readers get the full sentence once, via aria-label.
 */
export function LineReveal({
  lines,
  className = "",
  delay = 0,
  as = "h2",
  onView = true,
}: {
  lines: React.ReactNode[];
  className?: string;
  delay?: number;
  as?: "h1" | "h2" | "h3" | "p";
  onView?: boolean;
}) {
  const reduce = useReducedMotion();
  const Tag = as;
  const label = lines.map((l) => (typeof l === "string" ? l : "")).join(" ").trim();

  return (
    <Tag className={className} aria-label={label || undefined}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.08em] -mb-[0.08em]" aria-hidden={label ? true : undefined}>
          <motion.span
            className="block will-change-transform"
            initial={reduce ? false : { y: "105%", rotate: 2 }}
            {...(onView
              ? { whileInView: { y: "0%", rotate: 0 }, viewport: { once: true, margin: "0px 0px -10% 0px" } }
              : { animate: { y: "0%", rotate: 0 } })}
            transition={{ duration: 1.05, delay: delay + i * 0.09, ease: [0.16, 1, 0.3, 1] }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}
