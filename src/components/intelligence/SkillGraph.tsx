"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from "d3-force";
import { ArrowUpRight, Network, Rows3 } from "lucide-react";
import { EvidenceBadge, EvidenceDot } from "@/components/ui/EvidenceBadge";
import { LEVEL_LABEL } from "@/lib/assessment/rubric";
import { EVIDENCE_LEVELS, evidence, type EvidenceLevel } from "@/lib/evidence";
import type { GraphNode, SkillGraphData } from "@/lib/graph/build";

type SimNode = SimulationNodeDatum & { id: string; r: number; category: string };
type Placed = { node: GraphNode; x: number; y: number; r: number };

const W = 960;
const H = 600;

/** Deterministic layout: same skills → same picture, so the graph feels stable between visits. */
function layout(data: SkillGraphData): { placed: Placed[]; box: [number, number, number, number] } {
  const cats = [...new Set(data.nodes.map((n) => n.category ?? "Other"))].sort();
  const ring = Math.min(W, H) * (cats.length > 1 ? 0.28 : 0);
  const center = new Map(cats.map((c, i) => [c, { x: W / 2 + Math.cos((i / cats.length) * Math.PI * 2 - Math.PI / 2) * ring, y: H / 2 + Math.sin((i / cats.length) * Math.PI * 2 - Math.PI / 2) * ring }]));
  const nodes: SimNode[] = data.nodes.map((n, i) => {
    const c = center.get(n.category ?? "Other")!;
    return { id: n.id, category: n.category ?? "Other", r: 9 + Math.min(n.evidence_count, 5) * 2.6, x: c.x + Math.cos(i * 2.4) * 30, y: c.y + Math.sin(i * 2.4) * 30 };
  });
  const links = data.edges.map((e) => ({ source: e.source, target: e.target, kind: e.kind, weight: e.weight }));
  const sim = forceSimulation(nodes)
    .force("charge", forceManyBody().strength(-160))
    .force("link", forceLink<SimNode, (typeof links)[number]>(links).id((d) => d.id).distance((l) => (l.kind === "project" ? 70 : 110)).strength((l) => (l.kind === "project" ? 0.5 : 0.15)))
    .force("x", forceX<SimNode>((d) => center.get(d.category)!.x).strength(0.09))
    .force("y", forceY<SimNode>((d) => center.get(d.category)!.y).strength(0.09))
    .force("collide", forceCollide<SimNode>((d) => d.r + 26))
    .stop();
  for (let i = 0; i < 320; i++) sim.tick();
  const byId = new Map(data.nodes.map((n) => [n.id, n]));
  const placed = nodes.map((s) => ({ node: byId.get(s.id)!, x: s.x ?? 0, y: s.y ?? 0, r: s.r }));
  const pad = 70;
  const xs = placed.map((p) => p.x);
  const ys = placed.map((p) => p.y);
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return { placed, box: [minX, minY, Math.max(...xs) + pad - minX, Math.max(...ys) + pad - minY] };
}

export function SkillGraph({ data, owner = false }: { data: SkillGraphData; owner?: boolean }) {
  const reduce = useReducedMotion();
  const [view, setView] = useState<"graph" | "list">("graph");
  const [selected, setSelected] = useState<string | null>(() => data.nodes[0]?.id ?? null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [hidden, setHidden] = useState<Set<EvidenceLevel>>(new Set());
  const { placed, box } = useMemo(() => layout(data), [data]);
  const pos = useMemo(() => new Map(placed.map((p) => [p.node.id, p])), [placed]);

  const focus = hovered ?? selected;
  const neighbours = useMemo(() => {
    const set = new Set<string>();
    if (!focus) return set;
    for (const e of data.edges) {
      if (e.source === focus) set.add(e.target);
      if (e.target === focus) set.add(e.source);
    }
    return set;
  }, [focus, data.edges]);

  const visible = (n: GraphNode) => !hidden.has(n.evidence_level);
  const current = data.nodes.find((n) => n.id === selected) ?? null;
  const toggle = (l: EvidenceLevel) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(l)) next.delete(l);
      else next.add(l);
      return next;
    });

  if (!data.nodes.length) return null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by evidence level">
          {EVIDENCE_LEVELS.map((l) => {
            const count = data.nodes.filter((n) => n.evidence_level === l).length;
            return (
              <button
                key={l}
                type="button"
                aria-pressed={!hidden.has(l)}
                onClick={() => toggle(l)}
                disabled={!count}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors disabled:opacity-40 ${hidden.has(l) ? "border-line text-fg-faint" : "border-line-strong text-fg"}`}
              >
                <EvidenceDot level={l} className="size-2" /> {evidence[l].label} <span className="font-mono text-fg-faint">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="inline-flex rounded-full border border-line p-1" role="group" aria-label="View">
          {([["graph", Network, "Graph"], ["list", Rows3, "List"]] as const).map(([id, Icon, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs ${view === id ? "bg-fg/[0.09] text-fg" : "text-fg-muted"}`}>
              <Icon className="size-3.5" aria-hidden /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        {view === "graph" ? (
          <div className="dotgrid relative overflow-hidden rounded-panel border border-line bg-bg-sunken/60">
            <svg viewBox={box.join(" ")} className="block h-[26rem] w-full sm:h-[34rem]" role="group" aria-label={`Skill graph with ${data.nodes.length} skills. Use Tab to move between skills and Enter to see details.`}>
              <g aria-hidden>
                {data.edges.map((e) => {
                  const a = pos.get(e.source);
                  const b = pos.get(e.target);
                  if (!a || !b || !visible(a.node) || !visible(b.node)) return null;
                  const lit = focus && (e.source === focus || e.target === focus);
                  return (
                    <line
                      key={`${e.source}-${e.target}`}
                      x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                      stroke={e.kind === "project" ? "var(--volt)" : "var(--fg)"}
                      strokeOpacity={lit ? 0.75 : focus ? 0.07 : e.kind === "project" ? 0.35 : 0.14}
                      strokeWidth={e.kind === "project" ? 1.2 + Math.min(e.weight, 4) * 0.6 : 1}
                      strokeDasharray={e.kind === "related" ? "3 5" : undefined}
                      style={{ transition: "stroke-opacity .25s" }}
                    />
                  );
                })}
              </g>
              {placed.map(({ node: n, x, y, r }, i) => {
                if (!visible(n)) return null;
                const color = evidence[n.evidence_level].color;
                const dim = focus && focus !== n.id && !neighbours.has(n.id);
                const isSel = selected === n.id;
                return (
                  <motion.g
                    key={n.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSel}
                    aria-label={`${n.name}: ${evidence[n.evidence_level].label}, self-rated ${n.proficiency}, ${n.evidence_count} evidence item${n.evidence_count === 1 ? "" : "s"}`}
                    initial={reduce ? false : { opacity: 0, scale: 0.4 }}
                    animate={{ opacity: dim ? 0.25 : 1, scale: 1 }}
                    transition={{ delay: reduce ? 0 : Math.min(i * 0.025, 0.6), duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    style={{ transformOrigin: `${x}px ${y}px`, cursor: "pointer", outline: "none" }}
                    className="group"
                    onClick={() => setSelected(n.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelected(n.id);
                      }
                    }}
                    onPointerEnter={() => setHovered(n.id)}
                    onPointerLeave={() => setHovered(null)}
                    onFocus={() => setHovered(n.id)}
                    onBlur={() => setHovered(null)}
                  >
                    <circle cx={x} cy={y} r={r + 9} fill="transparent" className="group-focus-visible:stroke-[var(--volt-bright)]" strokeWidth={2} />
                    {isSel && <circle cx={x} cy={y} r={r + 6} fill="none" stroke="var(--fg)" strokeOpacity={0.5} strokeWidth={1} />}
                    {n.evidence_level === "self" ? (
                      <circle cx={x} cy={y} r={r} fill="var(--bg)" stroke={color} strokeWidth={2} />
                    ) : (
                      <circle cx={x} cy={y} r={r} fill={color} />
                    )}
                    {n.evidence_level === "verified" && <circle cx={x} cy={y} r={r + 3.5} fill="none" stroke={color} strokeWidth={1} />}
                    <text x={x} y={y + r + 15} textAnchor="middle" fontSize={11.5} fill="var(--fg)" fillOpacity={0.85} style={{ fontFamily: "var(--font-code), monospace", pointerEvents: "none" }}>
                      {n.name}
                    </text>
                  </motion.g>
                );
              })}
            </svg>
            <p className="pointer-events-none absolute bottom-3 left-4 flex gap-4 text-[0.68rem] text-fg-faint">
              <span className="flex items-center gap-1.5"><span className="h-px w-5 bg-volt-fill" /> Shared project</span>
              <span className="flex items-center gap-1.5"><span className="w-5 border-t border-dashed border-fg/40" /> Related skill</span>
              <span>Size = evidence</span>
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-panel border border-line">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-fg-faint">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-medium">Skill</th>
                  <th className="px-4 py-3 font-medium">Evidence level</th>
                  <th className="px-4 py-3 font-medium">Self-rated</th>
                  <th className="px-4 py-3 font-medium">Evidence</th>
                  <th className="px-4 py-3 font-medium">Assessed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.nodes.filter(visible).map((n) => (
                  <tr key={n.id} className={selected === n.id ? "bg-fg/[0.04]" : ""}>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => setSelected(n.id)} className="font-semibold hover:text-volt-bright">{n.name}</button>
                      <p className="text-xs text-fg-faint">{n.category ?? "Custom"}</p>
                    </td>
                    <td className="px-4 py-3"><EvidenceBadge level={n.evidence_level} /></td>
                    <td className="px-4 py-3 capitalize">{n.proficiency}</td>
                    <td className="px-4 py-3 font-mono">{n.evidence_count}</td>
                    <td className="px-4 py-3">{n.assessment ? `${n.assessment.level} · ${LEVEL_LABEL[n.assessment.level as 1 | 2 | 3 | 4]}` : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <aside aria-live="polite" className="glass edge rounded-panel p-5">
          {current ? (
            <div>
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-fg-faint">{current.category ?? "Custom skill"}</p>
              <h3 className="mt-1 text-2xl font-bold tracking-tight">{current.name}</h3>
              <EvidenceBadge level={current.evidence_level} className="mt-3" />
              <p className="mt-3 text-xs leading-relaxed text-fg-muted">{evidence[current.evidence_level].summary}</p>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-xs text-fg-faint">Self-rated</dt><dd className="capitalize">{current.proficiency}</dd></div>
                <div><dt className="text-xs text-fg-faint">Evidence items</dt><dd className="font-mono">{current.evidence_count}</dd></div>
                <div className="col-span-2">
                  <dt className="text-xs text-fg-faint">Latest AI assessment</dt>
                  <dd>{current.assessment ? `${current.assessment.level} · ${LEVEL_LABEL[current.assessment.level as 1 | 2 | 3 | 4]}, ${new Date(current.assessment.completed_at).toLocaleDateString("en", { month: "short", year: "numeric" })}` : "Not assessed yet"}</dd>
                </div>
                <div className="col-span-2"><dt className="text-xs text-fg-faint">Last updated</dt><dd>{new Date(current.updated_at).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}</dd></div>
              </dl>
              {current.projects.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs text-fg-faint">Supporting projects</p>
                  <ul className="mt-1.5 space-y-1 text-sm">
                    {current.projects.map((p) => (
                      <li key={p.id}>{p.href ? <Link href={p.href} className="hover:text-volt-bright">{p.title}</Link> : p.title}</li>
                    ))}
                  </ul>
                </div>
              )}
              {current.related.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs text-fg-faint">Related skills</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {current.related.map((r) => (
                      <li key={r.skill_id} className={`rounded-full border px-2.5 py-1 text-xs ${r.held ? "border-line-strong" : "border-dashed border-line text-fg-muted"}`} title={r.held ? undefined : owner ? "Not on your profile yet" : "Not on this profile"}>
                        {r.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {owner && (
                <Link href={`/dashboard/skills/${current.id}`} className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-volt-bright hover:underline">
                  Evidence and assessment <ArrowUpRight className="size-4" aria-hidden />
                </Link>
              )}
            </div>
          ) : (
            <p className="text-sm text-fg-muted">Select a skill to see its details.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
