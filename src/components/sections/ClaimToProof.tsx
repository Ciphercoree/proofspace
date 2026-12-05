"use client";

import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { useRef, useState } from "react";
import { BadgeCheck, Bot, FolderGit2, GitBranch, Quote } from "lucide-react";
import { EvidenceBadge } from "@/components/ui/EvidenceBadge";
import type { EvidenceLevel } from "@/lib/evidence";

const STAGES: {
  level: EvidenceLevel;
  step: string;
  title: string;
  body: string;
}[] = [
  {
    level: "self",
    step: "01 · Claim",
    title: "It starts as a claim.",
    body: "“Proficient in React.” On a CV, that sentence carries the same weight whether it took one weekend or five years. On PROOFSPACE it is shown as exactly what it is: self-reported.",
  },
  {
    level: "self",
    step: "02 · Evidence",
    title: "Then you attach the work.",
    body: "Link the project that shows it: the repository, a live demo, screenshots, a write-up of the decisions you made. The skill now points at something real.",
  },
  {
    level: "ai",
    step: "03 · Assessment",
    title: "The work is assessed in the open.",
    body: "The evidence is evaluated against a published rubric. You see every criterion, every score, what is missing and what to practise next. It is guidance, never a credential.",
  },
  {
    level: "ai",
    step: "04 · Verification",
    title: "Facts get verified. Specifically.",
    body: "Where something can be checked, it is: here, that the repository really is yours. A verification names its method, issuer and date, and it confirms a fact about the evidence. It never turns a score into a credential.",
  },
];

const RUBRIC = [
  { label: "Component architecture", score: 4 },
  { label: "State management", score: 3 },
  { label: "Accessibility", score: 2 },
  { label: "Testing", score: 1 },
];

export function ClaimToProof() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [stage, setStage] = useState(0);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setStage(
      Math.min(STAGES.length - 1, Math.floor(v * STAGES.length * 0.999)),
    );
  });

  const t = (d = 0) =>
    reduce
      ? { duration: 0 }
      : { duration: 0.7, delay: d, ease: [0.16, 1, 0.3, 1] as const };
  const s = STAGES[stage];

  return (
    <section
      ref={ref}
      aria-labelledby="ctp-title"
      className="relative h-[360vh]"
    >
      {/* Screen readers get all four stages at once */}
      <div className="sr-only">
        <h2 id="ctp-title">From claim to proof</h2>
        <ol>
          {STAGES.map((st) => (
            <li key={st.step}>
              {st.title} {st.body}
            </li>
          ))}
        </ol>
      </div>

      <div
        aria-hidden
        className="sticky top-0 flex h-[100svh] items-center overflow-hidden"
      >
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
          {/* Narrative */}
          <div className="relative flex gap-6 sm:gap-10">
            <div className="relative mt-2 hidden w-px self-stretch bg-line sm:block">
              <motion.div
                className="absolute inset-x-0 top-0 origin-top bg-volt-fill"
                style={{ scaleY: progress, height: "100%" }}
              />
            </div>
            <div className="min-h-[19rem] sm:min-h-[22rem]">
              <p className="kicker">From claim to proof</p>
              <AnimatePresence mode="wait">
                <motion.div
                  key={stage}
                  initial={reduce ? false : { opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -18 }}
                  transition={t()}
                >
                  <p className="mt-8 font-mono text-sm text-volt-bright">
                    {s.step}
                  </p>
                  <h3 className="mt-3 max-w-[14ch] text-headline font-bold">
                    {s.title}
                  </h3>
                  <p className="mt-6 max-w-md text-base leading-relaxed text-fg-muted sm:text-lg">
                    {s.body}
                  </p>
                </motion.div>
              </AnimatePresence>
              <div className="mt-8 flex gap-2">
                {STAGES.map((st, i) => (
                  <span
                    key={st.step}
                    className={`h-1 rounded-full transition-all duration-500 ${i === stage ? "w-10 bg-volt-fill" : i < stage ? "w-4 bg-fg/40" : "w-4 bg-fg/15"}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* The skill card that accumulates proof */}
          <div className="relative">
            <div
              aria-hidden
              className="glow absolute inset-10 -z-10 opacity-40"
            />
            <div className="glass edge rounded-panel p-5 sm:p-7">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-fg-faint">
                    Skill
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold sm:text-3xl">
                    React
                  </p>
                </div>
                <AnimatePresence mode="popLayout">
                  <motion.div
                    key={s.level}
                    initial={reduce ? false : { opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reduce ? undefined : { opacity: 0, scale: 0.85 }}
                    transition={t()}
                  >
                    <EvidenceBadge level={s.level} />
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* The final state sits invisibly in the same grid cell, so the card is
                  full height from the start and the growing panels shift nothing. */}
              <div className="mt-6 grid">
                <div className="invisible [grid-area:1/1]">
                  <Panels stage={STAGES.length - 1} still />
                </div>
                <div className="[grid-area:1/1]">
                  <Panels stage={stage} still={Boolean(reduce)} />
                </div>
              </div>
              <p className="mt-5 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-fg-faint">
                Illustrative example · not a real person
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The claim, evidence, assessment and verification panels, revealed up to `stage`. */
function Panels({ stage, still }: { stage: number; still: boolean }) {
  const t = (d = 0) =>
    still
      ? { duration: 0 }
      : { duration: 0.7, delay: d, ease: [0.16, 1, 0.3, 1] as const };
  return (
    <div className="space-y-3">
      {/* Claim */}
      <div className="flex gap-3 rounded-card border border-dashed border-line-strong p-4 text-sm text-fg-muted">
        <Quote className="mt-0.5 size-4 shrink-0 text-fg-faint" />
        <p>“Proficient in React. 2 years’ experience.”</p>
      </div>

      {/* Evidence */}
      <motion.div
        initial={false}
        animate={
          stage >= 1
            ? { opacity: 1, height: "auto" }
            : { opacity: 0, height: 0 }
        }
        transition={t()}
        className="overflow-hidden"
      >
        <div className="flex items-start gap-3 rounded-card border border-line bg-bg-raised/70 p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-fg/[0.06]">
            <FolderGit2 className="size-4.5" />
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-semibold">Realtime whiteboard</p>
            <p className="mt-0.5 text-fg-muted">
              React 19 · WebSockets · Canvas · Vitest
            </p>
            <p className="mt-2 flex items-center gap-1.5 font-mono text-xs text-fg-faint">
              <GitBranch className="size-3.5" /> github.com/example/whiteboard
            </p>
          </div>
        </div>
      </motion.div>

      {/* Assessment */}
      <motion.div
        initial={false}
        animate={
          stage >= 2
            ? { opacity: 1, height: "auto" }
            : { opacity: 0, height: 0 }
        }
        transition={t()}
        className="overflow-hidden"
      >
        <div className="rounded-card border border-line bg-bg-raised/70 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Bot className="size-4 text-ev-ai" /> Rubric: Frontend engineering ·
            junior
          </p>
          <ul className="mt-3 space-y-2.5">
            {RUBRIC.map((r, i) => (
              <li
                key={r.label}
                className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-xs"
              >
                <span className="text-fg-muted">{r.label}</span>
                <span className="font-mono text-fg-faint">{r.score}/4</span>
                <span className="col-span-2 h-1 overflow-hidden rounded-full bg-fg/10">
                  <motion.span
                    className="block h-full rounded-full bg-ev-ai"
                    initial={false}
                    animate={{
                      width: stage >= 2 ? `${(r.score / 4) * 100}%` : "0%",
                    }}
                    transition={t(0.15 + i * 0.08)}
                  />
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-fg-faint">
            Next: add tests for the sync layer · keyboard support for tools
          </p>
        </div>
      </motion.div>

      {/* Verification */}
      <motion.div
        initial={false}
        animate={
          stage >= 3
            ? { opacity: 1, height: "auto" }
            : { opacity: 0, height: 0 }
        }
        transition={t()}
        className="overflow-hidden"
      >
        <div className="rounded-card border border-ev-verified/40 bg-ev-verified/[0.06] p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <BadgeCheck className="size-4 text-ev-verified" /> Repository
            ownership verified
            <span className="ml-auto font-mono text-[0.62rem] font-normal uppercase tracking-[0.12em] text-fg-faint">
              Applies to the evidence
            </span>
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 font-mono text-[0.7rem]">
            {[
              ["Method", "GitHub OAuth"],
              ["Issuer", "PROOFSPACE"],
              ["Checked", "On submission"],
              ["Expires", "Re-checked yearly"],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="uppercase tracking-[0.12em] text-fg-faint">
                  {k}
                </dt>
                <dd className="mt-0.5 text-fg">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.div>
    </div>
  );
}
