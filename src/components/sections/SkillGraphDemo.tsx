"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { FileText, FolderGit2, ShieldCheck, Sparkles } from "lucide-react";
import { EvidenceBadge, EvidenceDot } from "@/components/ui/EvidenceBadge";
import { EVIDENCE_LEVELS, evidence, type EvidenceLevel } from "@/lib/evidence";

type Skill = {
  id: string;
  name: string;
  category: "Frontend" | "Design" | "Data" | "Communication" | "Tooling";
  level: EvidenceLevel;
  claimed: "Beginner" | "Intermediate" | "Advanced";
  x: number;
  y: number;
  proof: { kind: "project" | "assessment" | "verification" | "writing"; text: string }[];
};

// Example data for the demo. It describes a fictional profile, not a real person.
const SKILLS: Skill[] = [
  { id: "react", name: "React", category: "Frontend", level: "ai", claimed: "Intermediate", x: 300, y: 170,
    proof: [{ kind: "project", text: "Realtime whiteboard (repository + live demo)" }, { kind: "assessment", text: "Frontend rubric: 10 / 16 points" }] },
  { id: "ts", name: "TypeScript", category: "Frontend", level: "ai", claimed: "Intermediate", x: 170, y: 105,
    proof: [{ kind: "project", text: "Realtime whiteboard" }, { kind: "assessment", text: "Type-safety criteria: 3 / 4" }] },
  { id: "css", name: "CSS & layout", category: "Frontend", level: "self", claimed: "Advanced", x: 405, y: 85, proof: [] },
  { id: "a11y", name: "Accessibility", category: "Frontend", level: "self", claimed: "Beginner", x: 420, y: 255, proof: [] },
  { id: "test", name: "Testing", category: "Frontend", level: "self", claimed: "Beginner", x: 190, y: 250,
    proof: [{ kind: "assessment", text: "Flagged as a gap in the React assessment" }] },
  { id: "git", name: "Git", category: "Tooling", level: "verified", claimed: "Intermediate", x: 95, y: 205,
    proof: [{ kind: "verification", text: "Repository ownership confirmed via GitHub sign-in" }] },
  { id: "figma", name: "UI design", category: "Design", level: "review", claimed: "Intermediate", x: 560, y: 120,
    proof: [{ kind: "project", text: "Habit tracker case study" }, { kind: "assessment", text: "Reviewed by a design mentor (named on the record)" }] },
  { id: "ux", name: "UX research", category: "Design", level: "self", claimed: "Beginner", x: 600, y: 270, proof: [] },
  { id: "write", name: "Technical writing", category: "Communication", level: "ai", claimed: "Intermediate", x: 545, y: 395,
    proof: [{ kind: "writing", text: "Post: How the whiteboard syncs state" }, { kind: "assessment", text: "Clarity rubric: 7 / 8 points" }] },
  { id: "sql", name: "SQL", category: "Data", level: "ai", claimed: "Intermediate", x: 225, y: 400,
    proof: [{ kind: "project", text: "Library analytics dashboard" }, { kind: "assessment", text: "Query design: 3 / 4" }] },
  { id: "py", name: "Python", category: "Data", level: "verified", claimed: "Intermediate", x: 95, y: 340,
    proof: [{ kind: "verification", text: "Course credential confirmed with the issuing organisation" }, { kind: "project", text: "Library analytics dashboard" }] },
  { id: "viz", name: "Data visualisation", category: "Data", level: "self", claimed: "Intermediate", x: 390, y: 400,
    proof: [{ kind: "project", text: "Library analytics dashboard (not yet assessed)" }] },
];

const EDGES: [string, string][] = [
  ["react", "ts"], ["react", "css"], ["react", "a11y"], ["react", "test"], ["ts", "test"], ["git", "ts"],
  ["css", "figma"], ["figma", "ux"], ["a11y", "ux"], ["ux", "write"], ["sql", "py"], ["py", "git"],
  ["viz", "sql"], ["viz", "figma"], ["viz", "write"], ["test", "sql"],
];

const ICONS = { project: FolderGit2, assessment: Sparkles, verification: ShieldCheck, writing: FileText };

export function SkillGraphDemo() {
  const reduce = useReducedMotion();
  const [selected, setSelected] = useState("react");
  const [visible, setVisible] = useState<Set<EvidenceLevel>>(new Set(EVIDENCE_LEVELS));

  const byId = useMemo(() => Object.fromEntries(SKILLS.map((s) => [s.id, s])), []);
  const sel = byId[selected];
  const related = EDGES.filter(([a, b]) => a === selected || b === selected).map(([a, b]) => (a === selected ? b : a));

  const toggle = (l: EvidenceLevel) =>
    setVisible((v) => {
      const next = new Set(v);
      if (next.has(l) && next.size > 1) next.delete(l);
      else next.add(l);
      return next;
    });

  return (
    <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
      <div className="glass edge relative overflow-hidden rounded-panel">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <span className="mr-2 font-mono text-[0.68rem] uppercase tracking-[0.14em] text-fg-faint">Show</span>
          {EVIDENCE_LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={visible.has(l)}
              onClick={() => toggle(l)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors ${
                visible.has(l) ? "border-line-strong text-fg" : "border-line text-fg-faint line-through"
              }`}
            >
              <EvidenceDot level={l} className="size-2" />
              {evidence[l].label}
            </button>
          ))}
          <span className="ml-auto font-mono text-[0.62rem] uppercase tracking-[0.14em] text-fg-faint">
            Example profile · fictional
          </span>
        </div>

        <svg viewBox="0 0 700 480" className="dotgrid block h-auto w-full" role="group" aria-label="Example skill graph. Choose a skill to see its evidence.">
          {EDGES.map(([a, b]) => {
            const A = byId[a];
            const B = byId[b];
            const on = a === selected || b === selected;
            const hidden = !visible.has(A.level) || !visible.has(B.level);
            return (
              <line
                key={`${a}-${b}`}
                x1={A.x} y1={A.y} x2={B.x} y2={B.y}
                stroke={on ? "var(--volt-bright)" : "var(--line-strong)"}
                strokeWidth={on ? 1.6 : 1}
                strokeDasharray={A.level === "self" || B.level === "self" ? "3 5" : undefined}
                opacity={hidden ? 0.15 : 1}
                className="transition-[stroke,opacity] duration-300"
              />
            );
          })}
          {SKILLS.map((s) => {
            const color = evidence[s.level].color;
            const isSel = s.id === selected;
            const dim = !visible.has(s.level);
            const isRel = related.includes(s.id);
            return (
              <g
                key={s.id}
                role="button"
                tabIndex={dim ? -1 : 0}
                aria-pressed={isSel}
                aria-label={`${s.name}, ${evidence[s.level].label}`}
                onClick={() => !dim && setSelected(s.id)}
                onKeyDown={(e) => {
                  if (!dim && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setSelected(s.id);
                  }
                }}
                className="cursor-pointer outline-none [&:focus-visible>circle:first-child]:stroke-volt-bright"
                style={{ opacity: dim ? 0.18 : 1, transition: "opacity .3s" }}
              >
                <circle cx={s.x} cy={s.y} r={26} fill="transparent" stroke="transparent" strokeWidth={2} />
                {isSel && !reduce && (
                  <circle cx={s.x} cy={s.y} r={12} fill="none" stroke={color} strokeWidth={1}
                    style={{ transformOrigin: `${s.x}px ${s.y}px`, animation: "pulse-ring 1.8s ease-out infinite" }} />
                )}
                <circle
                  cx={s.x} cy={s.y} r={isSel ? 11 : isRel ? 9 : 8}
                  fill={s.level === "self" ? "var(--bg)" : color}
                  stroke={color} strokeWidth={s.level === "self" ? 1.8 : 0}
                  className="transition-all duration-300"
                />
                {s.level === "verified" && (
                  <circle cx={s.x} cy={s.y} r={isSel ? 16 : 13} fill="none" stroke={color} strokeWidth={1} />
                )}
                <text
                  x={s.x} y={s.y + 32} textAnchor="middle"
                  className={`font-mono text-[12px] transition-colors ${isSel ? "fill-fg" : "fill-fg-muted"}`}
                >
                  {s.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="glass edge rounded-panel p-6" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={sel.id}
            initial={reduce ? false : { opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -10 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-fg-faint">{sel.category}</p>
            <h3 className="mt-1 text-3xl font-bold tracking-tight">{sel.name}</h3>
            <EvidenceBadge level={sel.level} className="mt-4" />
            <p className="mt-4 text-sm leading-relaxed text-fg-muted">{evidence[sel.level].summary}</p>

            <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-line py-4 text-sm">
              <div>
                <dt className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-fg-faint">Self-rated</dt>
                <dd className="mt-1">{sel.claimed}</dd>
              </div>
              <div>
                <dt className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-fg-faint">Evidence items</dt>
                <dd className="mt-1">{sel.proof.length}</dd>
              </div>
            </dl>

            <h4 className="mt-5 text-sm font-semibold">Evidence</h4>
            {sel.proof.length ? (
              <ul className="mt-3 space-y-2">
                {sel.proof.map((p) => {
                  const Icon = ICONS[p.kind];
                  return (
                    <li key={p.text} className="flex gap-3 rounded-xl bg-fg/[0.04] px-3 py-2.5 text-sm text-fg-muted">
                      <Icon className="mt-0.5 size-4 shrink-0 text-fg" aria-hidden />
                      {p.text}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-line-strong px-3 py-3 text-sm text-fg-faint">
                No evidence attached yet. This skill stays a claim until there is work to point to.
              </p>
            )}

            {related.length > 0 && (
              <>
                <h4 className="mt-5 text-sm font-semibold">Related skills</h4>
                <div className="mt-3 flex flex-wrap gap-2">
                  {related.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelected(id)}
                      className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-fg-muted transition-colors hover:border-line-strong hover:text-fg"
                    >
                      <EvidenceDot level={byId[id].level} className="size-2" />
                      {byId[id].name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
