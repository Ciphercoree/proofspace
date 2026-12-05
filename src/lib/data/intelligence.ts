import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import type { Rubric } from "@/lib/assessment/rubric";
import { requireMember } from "@/lib/auth/dal";
import type { AssessmentRow, CareerRole, Milestone, Roadmap, SkillCategory, SkillEvidence } from "@/lib/db/types";
import type { EvidenceLevel } from "@/lib/evidence";
import { buildGraph } from "@/lib/graph/build";
import type { HeldSkill, RoleSkill } from "@/lib/growth/plan";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient, createPublicClient } from "@/lib/supabase/server";

/** A pending assessment older than this is treated as failed (the request died). */
export const STALE_PENDING_MS = 15 * 60_000;

export type ProjectLite = {
  id: string;
  owner_id: string;
  title: string;
  slug: string;
  status: "draft" | "published";
  summary: string | null;
  description: string | null;
  my_role: string | null;
  technologies: string[];
  repo_url: string | null;
  demo_url: string | null;
  video_url: string | null;
  started_on: string | null;
  completed_on: string | null;
};
const PROJECT_LITE = "id, owner_id, title, slug, status, summary, description, my_role, technologies, repo_url, demo_url, video_url, started_on, completed_on";

export type EvidenceView = {
  key: string;
  /** "linked": the project lists this skill · "added": attached from the skill page */
  source: "linked" | "added";
  evidence_id: string | null;
  kind: "project" | "link" | "note";
  title: string;
  project: ProjectLite | null;
  url: string | null;
  note: string | null;
  created_at: string | null;
};

/** The rubric new assessments use. */
export async function getActiveRubric(db: SupabaseClient): Promise<Rubric | null> {
  const { data } = await db
    .from("assessment_rubrics")
    .select("id, slug, version, title, description, criteria")
    .eq("slug", "demonstrated-skill")
    .eq("is_active", true)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as Rubric) ?? null;
}

/**
 * Everything that currently backs one of a member's skills: their own
 * projects that list the skill, plus evidence attached on the skill page.
 * Works with the member's client (RLS) or the admin client (server jobs).
 */
export async function collectEvidence(db: SupabaseClient, userId: string, userSkill: { id: string; skill_id: string }): Promise<EvidenceView[]> {
  const [linked, added] = await Promise.all([
    db.from("project_skills").select(`project:projects!inner(${PROJECT_LITE})`).eq("skill_id", userSkill.skill_id).eq("project.owner_id", userId),
    db.from("skill_evidence").select(`*, project:projects(${PROJECT_LITE})`).eq("user_skill_id", userSkill.id).eq("user_id", userId).order("created_at"),
  ]);
  const out: EvidenceView[] = [];
  const seen = new Set<string>();
  for (const row of (linked.data ?? []) as unknown as { project: ProjectLite }[]) {
    seen.add(row.project.id);
    out.push({ key: `p:${row.project.id}`, source: "linked", evidence_id: null, kind: "project", title: row.project.title, project: row.project, url: null, note: null, created_at: null });
  }
  for (const e of (added.data ?? []) as (SkillEvidence & { project: ProjectLite | null })[]) {
    if (e.project_id && seen.has(e.project_id)) continue;
    if (e.kind === "project" && !e.project) continue; // project no longer visible
    out.push({ key: `e:${e.id}`, source: "added", evidence_id: e.id, kind: e.kind, title: e.project?.title ?? e.title, project: e.project, url: e.url, note: e.note, created_at: e.created_at });
  }
  return out;
}

export function isStale(a: Pick<AssessmentRow, "status" | "created_at">) {
  return a.status === "pending" && Date.now() - new Date(a.created_at).getTime() > STALE_PENDING_MS;
}

export async function getMySkillDetail(userSkillId: string) {
  const { user } = await requireMember();
  const db = await createClient();
  const { data: us } = await db
    .from("user_skills")
    .select("*, skill:skills(id, slug, name, category_id, category:skill_categories(name))")
    .eq("id", userSkillId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!us) return null;
  const userSkill = us as {
    id: string; user_id: string; skill_id: string; proficiency: string; evidence_level: EvidenceLevel; is_public: boolean; created_at: string; updated_at: string;
    skill: { id: string; slug: string; name: string; category: { name: string } | null };
  };

  const [evidence, assessments, relations, owned, collab, rubric] = await Promise.all([
    collectEvidence(db, user.id, userSkill),
    db.from("assessments").select("*").eq("user_skill_id", userSkill.id).order("created_at", { ascending: false }).limit(20),
    db
      .from("skill_relations")
      .select("skill_id, related_id, a:skills!skill_relations_skill_id_fkey(name), b:skills!skill_relations_related_id_fkey(name)")
      .or(`skill_id.eq.${userSkill.skill_id},related_id.eq.${userSkill.skill_id}`),
    db.from("projects").select("id, title, status").eq("owner_id", user.id).order("updated_at", { ascending: false }),
    db.from("project_collaborators").select("project:projects(id, title, status)").eq("user_id", user.id).eq("status", "accepted"),
    getActiveRubric(db),
  ]);

  const cited = new Set(evidence.map((e) => e.project?.id).filter(Boolean));
  const citable = [
    ...((owned.data ?? []) as { id: string; title: string; status: string }[]),
    ...(((collab.data ?? []) as unknown as { project: { id: string; title: string; status: string } | null }[]).map((c) => c.project).filter(Boolean) as { id: string; title: string; status: string }[]),
  ].filter((p) => !cited.has(p.id));

  const related = ((relations.data ?? []) as unknown as { skill_id: string; related_id: string; a: { name: string }; b: { name: string } }[]).map((r) =>
    r.skill_id === userSkill.skill_id ? { skill_id: r.related_id, name: r.b.name } : { skill_id: r.skill_id, name: r.a.name },
  );

  return {
    userSkill,
    evidence,
    assessments: ((assessments.data ?? []) as AssessmentRow[]).map((a) => (isStale(a) ? { ...a, status: "failed" as const, error: a.error ?? "The assessment didn’t finish." } : a)),
    related,
    citable,
    rubric,
  };
}

/** Per-skill state used by the graph and the roadmap. */
async function loadMySkillState(db: SupabaseClient, userId: string) {
  const [skills, cats, linked, added, assessed] = await Promise.all([
    db.from("user_skills").select("id, skill_id, proficiency, evidence_level, updated_at, skill:skills(name, category_id)").eq("user_id", userId),
    db.from("skill_categories").select("id, slug, name, sort"),
    db.from("project_skills").select("skill_id, project:projects!inner(id, title, owner_id)").eq("project.owner_id", userId),
    db.from("skill_evidence").select("user_skill_id, kind, project:projects(id, title)").eq("user_id", userId),
    db.from("assessments").select("user_skill_id, overall_level, sufficiency, completed_at").eq("user_id", userId).eq("status", "completed").order("completed_at", { ascending: false }),
  ]);
  const catName = new Map(((cats.data ?? []) as SkillCategory[]).map((c) => [c.id, c.name]));
  const rows = (skills.data ?? []) as unknown as { id: string; skill_id: string; proficiency: string; evidence_level: EvidenceLevel; updated_at: string; skill: { name: string; category_id: number | null } }[];
  const skillOfUs = new Map(rows.map((r) => [r.id, r.skill_id]));

  const projectSkills: { project_id: string; skill_id: string; title: string; href?: string }[] = ((linked.data ?? []) as unknown as { skill_id: string; project: { id: string; title: string } }[]).map((r) => ({
    project_id: r.project.id, skill_id: r.skill_id, title: r.project.title, href: `/dashboard/projects/${r.project.id}`,
  }));
  const evidenceCounts: Record<string, number> = {};
  for (const e of (added.data ?? []) as unknown as { user_skill_id: string; kind: string; project: { id: string; title: string } | null }[]) {
    if (e.kind === "project" && e.project) {
      const sid = skillOfUs.get(e.user_skill_id);
      if (sid) projectSkills.push({ project_id: e.project.id, skill_id: sid, title: e.project.title });
    } else if (e.kind !== "project") {
      evidenceCounts[e.user_skill_id] = (evidenceCounts[e.user_skill_id] ?? 0) + 1;
    }
  }
  const assessments: Record<string, { level: number; sufficiency: string; completed_at: string }> = {};
  for (const a of (assessed.data ?? []) as { user_skill_id: string; overall_level: number; sufficiency: string; completed_at: string }[]) {
    assessments[a.user_skill_id] ??= { level: a.overall_level, sufficiency: a.sufficiency, completed_at: a.completed_at };
  }
  return { rows, catName, projectSkills, evidenceCounts, assessments };
}

async function loadRelations(db: SupabaseClient, skillIds: string[]) {
  if (!skillIds.length) return [];
  const list = skillIds.join(",");
  const { data } = await db
    .from("skill_relations")
    .select("skill_id, related_id, a:skills!skill_relations_skill_id_fkey(name), b:skills!skill_relations_related_id_fkey(name)")
    .or(`skill_id.in.(${list}),related_id.in.(${list})`);
  return ((data ?? []) as unknown as { skill_id: string; related_id: string; a: { name: string }; b: { name: string } }[]).map((r) => ({
    a: r.skill_id, b: r.related_id, a_name: r.a.name, b_name: r.b.name,
  }));
}

export async function getMyGraph() {
  const { user } = await requireMember();
  const db = await createClient();
  const s = await loadMySkillState(db, user.id);
  const relations = await loadRelations(db, s.rows.map((r) => r.skill_id));
  return buildGraph({
    skills: s.rows.map((r) => ({
      id: r.id, skill_id: r.skill_id, name: r.skill.name, category: r.skill.category_id ? s.catName.get(r.skill.category_id) ?? null : null,
      proficiency: r.proficiency, evidence_level: r.evidence_level, updated_at: r.updated_at,
    })),
    projectSkills: s.projectSkills,
    evidenceCounts: s.evidenceCounts,
    assessments: s.assessments,
    relations,
  });
}

/** Career roles and the skills each needs. Public and cached. */
export async function getCareerRoles(): Promise<(CareerRole & { skills: RoleSkill[] })[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("career-roles");
  if (!supabaseConfigured) return [];
  const db = createPublicClient();
  const [roles, rs] = await Promise.all([
    db.from("career_roles").select("id, slug, title, summary, sort").order("sort"),
    db.from("role_skills").select("role_id, skill_id, importance, target, skill:skills(name)"),
  ]);
  const byRole = new Map<number, RoleSkill[]>();
  for (const r of (rs.data ?? []) as unknown as { role_id: number; skill_id: string; importance: "core" | "supporting"; target: string; skill: { name: string } }[]) {
    const list = byRole.get(r.role_id) ?? [];
    list.push({ skill_id: r.skill_id, name: r.skill.name, importance: r.importance, target: r.target });
    byRole.set(r.role_id, list);
  }
  return ((roles.data ?? []) as CareerRole[]).map((r) => ({ ...r, skills: byRole.get(r.id) ?? [] }));
}

/** The member's skills reduced to what the roadmap planner needs. */
export async function getMyHeldSkills(db: SupabaseClient, userId: string): Promise<(HeldSkill & { user_skill_id: string })[]> {
  const s = await loadMySkillState(db, userId);
  const projectCount = new Map<string, Set<string>>();
  for (const p of s.projectSkills) {
    const set = projectCount.get(p.skill_id) ?? new Set();
    set.add(p.project_id);
    projectCount.set(p.skill_id, set);
  }
  return s.rows.map((r) => ({
    user_skill_id: r.id,
    skill_id: r.skill_id,
    proficiency: r.proficiency,
    evidence_level: r.evidence_level,
    evidence_count: (projectCount.get(r.skill_id)?.size ?? 0) + (s.evidenceCounts[r.id] ?? 0),
  }));
}

export async function getMyRoadmap() {
  const { user } = await requireMember();
  const db = await createClient();
  const [{ data: roadmap }, roles] = await Promise.all([
    db.from("roadmaps").select("*").eq("user_id", user.id).eq("status", "active").maybeSingle(),
    getCareerRoles(),
  ]);
  const held = await getMyHeldSkills(db, user.id);
  if (!roadmap) return { roadmap: null, roles, held, milestones: [] as Milestone[], role: null };
  const { data: milestones } = await db.from("roadmap_milestones").select("*").eq("roadmap_id", roadmap.id).order("position").order("created_at");
  return {
    roadmap: roadmap as Roadmap,
    role: roles.find((r) => r.id === roadmap.role_id) ?? null,
    roles,
    held,
    milestones: (milestones ?? []) as Milestone[],
  };
}
