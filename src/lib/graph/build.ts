/**
 * Builds the skill graph from plain rows. Pure, so the same function serves
 * the owner's dashboard and public profiles (which pass only public rows).
 */
import type { EvidenceLevel } from "@/lib/evidence";

export type GraphNode = {
  id: string; // user_skill id
  skill_id: string;
  name: string;
  category: string | null;
  proficiency: string;
  evidence_level: EvidenceLevel;
  projects: { id: string; title: string; href?: string }[];
  evidence_count: number;
  assessment: { level: number; sufficiency: string; completed_at: string } | null;
  updated_at: string;
  related: { skill_id: string; name: string; held: boolean }[];
};
export type GraphEdge = { source: string; target: string; kind: "related" | "project"; weight: number };
export type SkillGraphData = { nodes: GraphNode[]; edges: GraphEdge[] };

export type GraphInput = {
  skills: { id: string; skill_id: string; name: string; category: string | null; proficiency: string; evidence_level: EvidenceLevel; updated_at: string }[];
  /** Which projects demonstrate which skills (by skill_id). */
  projectSkills: { project_id: string; skill_id: string; title: string; href?: string }[];
  /** Extra evidence items per user_skill id (links, notes, cited projects). */
  evidenceCounts: Record<string, number>;
  /** Latest completed assessment per user_skill id. */
  assessments: Record<string, { level: number; sufficiency: string; completed_at: string }>;
  /** Undirected relations from the catalogue, with names. */
  relations: { a: string; b: string; a_name: string; b_name: string }[];
};

export function buildGraph(input: GraphInput): SkillGraphData {
  const bySkill = new Map(input.skills.map((s) => [s.skill_id, s]));
  const projectsBySkill = new Map<string, GraphNode["projects"]>();
  const skillsByProject = new Map<string, string[]>();
  for (const ps of input.projectSkills) {
    if (!bySkill.has(ps.skill_id)) continue;
    const list = projectsBySkill.get(ps.skill_id) ?? [];
    if (!list.some((p) => p.id === ps.project_id)) list.push({ id: ps.project_id, title: ps.title, href: ps.href });
    projectsBySkill.set(ps.skill_id, list);
    const sk = skillsByProject.get(ps.project_id) ?? [];
    if (!sk.includes(ps.skill_id)) sk.push(ps.skill_id);
    skillsByProject.set(ps.project_id, sk);
  }

  const related = new Map<string, GraphNode["related"]>();
  const edges = new Map<string, GraphEdge>();
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  for (const r of input.relations) {
    for (const [from, to, toName] of [[r.a, r.b, r.b_name], [r.b, r.a, r.a_name]] as const) {
      if (!bySkill.has(from)) continue;
      const list = related.get(from) ?? [];
      if (!list.some((x) => x.skill_id === to)) list.push({ skill_id: to, name: toName, held: bySkill.has(to) });
      related.set(from, list);
    }
    const a = bySkill.get(r.a);
    const b = bySkill.get(r.b);
    if (a && b) edges.set(key(a.id, b.id), { source: a.id, target: b.id, kind: "related", weight: 1 });
  }
  for (const skillIds of skillsByProject.values()) {
    for (let i = 0; i < skillIds.length; i++)
      for (let j = i + 1; j < skillIds.length; j++) {
        const a = bySkill.get(skillIds[i])!;
        const b = bySkill.get(skillIds[j])!;
        const k = key(a.id, b.id);
        const e = edges.get(k);
        if (e && e.kind === "project") e.weight += 1;
        else edges.set(k, { source: a.id, target: b.id, kind: "project", weight: 1 }); // shared work outranks a catalogue relation
      }
  }

  const nodes: GraphNode[] = input.skills.map((s) => ({
    id: s.id,
    skill_id: s.skill_id,
    name: s.name,
    category: s.category,
    proficiency: s.proficiency,
    evidence_level: s.evidence_level,
    projects: projectsBySkill.get(s.skill_id) ?? [],
    evidence_count: (projectsBySkill.get(s.skill_id)?.length ?? 0) + (input.evidenceCounts[s.id] ?? 0),
    assessment: input.assessments[s.id] ?? null,
    updated_at: s.updated_at,
    related: (related.get(s.skill_id) ?? []).sort((x, y) => Number(y.held) - Number(x.held) || x.name.localeCompare(y.name)),
  }));
  return { nodes, edges: [...edges.values()] };
}
