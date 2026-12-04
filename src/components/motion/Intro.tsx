"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/ui/Logo";

const KEY = "ps-intro";

/**
 * Opening sequence, once per browser session: the proof path draws itself, the
 * wordmark rises, then the curtain lifts. An inline script in <head> marks the
 * document as done before paint for repeat visits and reduced-motion users, so
 * the overlay never flashes for them (see INTRO_SCRIPT).
 */
export function Intro() {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<"play" | "lift" | "gone">("play");

  useEffect(() => {
    if (document.documentElement.dataset.intro === "done") return;
    const lift = window.setTimeout(() => setPhase("lift"), 1250);
    const gone = window.setTimeout(() => {
      setPhase("gone");
      document.documentElement.dataset.intro = "done";
      try {
        sessionStorage.setItem(KEY, "1");
      } catch {}
    }, 2050);
    return () => {
      window.clearTimeout(lift);
      window.clearTimeout(gone);
    };
  }, []);

  if (phase === "gone" || reduce) return null;

  return (
    <motion.div
      data-intro-overlay
      aria-hidden
      className="fixed inset-0 z-[100] grid place-items-center bg-bg"
      initial={false}
      animate={phase === "lift" ? { clipPath: "inset(0 0 100% 0)" } : { clipPath: "inset(0 0 0% 0)" }}
      transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
    >
      <div className="flex flex-col items-center gap-6">
        <LogoMark animated className="size-16 text-fg" />
        <div className="overflow-hidden">
          <motion.p
            initial={{ y: "110%" }}
            animate={{ y: 0 }}
            transition={{ delay: 0.45, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="font-display text-2xl font-bold tracking-[-0.03em]"
          >
            PROOF<span className="text-fg-muted">SPACE</span>
          </motion.p>
        </div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.75, duration: 0.6 }}
          className="font-mono text-[0.7rem] uppercase tracking-[0.3em] text-fg-faint"
        >
          Your potential. Proven.
        </motion.p>
      </div>
    </motion.div>
  );
}

export const INTRO_SCRIPT = `try{if(sessionStorage.getItem("${KEY}")||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.intro="done"}catch(e){}`;
