import "server-only";
import { cache } from "react";
import { requireMember } from "@/lib/auth/dal";
import type { Application, ApplicationStatus, Opportunity, OpportunitySkill, Organization, OrgMember, ThreadMessage } from "@/lib/db/types";
import type { EvidenceLevel } from "@/lib/evidence";
import { rankCandidates, type Candidate, type QuerySkill } from "@/lib/matching/match";
import { createClient } from "@/lib/supabase/server";

/**
 * Employer Studio reads. Every query runs as the signed-in user, so RLS limits
 * it to the user's own organisation and to what candidates made public. Being
 * signed in is never enough on its own: each getter checks membership too.
 */

export type StudioMember = { role: OrgMember["role"]; org: Organization };

/** The signed-in member and their organisation, if they belong to one. */
export const getStudio = cache(async (next = "/studio") => {
  const { user, profile } = await requireMember(next);
  const db = await createClient();
  const { data } = await db.from("org_members").select("role, org:organizations!inner(*)").eq("user_id", user.id).maybeSingle();
  return { user, profile, member: (data as unknown as StudioMember | null) ?? null };
});

export type StudioOpportunityRow = Opportunity & { counts: Partial<Record<ApplicationStatus, number>>; total: number };

export async function getOrgOpportunities(orgId: string): Promise<StudioOpportunityRow[]> {
  const db = await createClient();
  const [opps, apps] = await Promise.all([
    db.from("opportunities").select("*").eq("org_id", orgId).order("updated_at", { ascending: false }),
    db.from("applications").select("opportunity_id, status, opportunity:opportunities!inner(org_id)").eq("opportunity.org_id", orgId),
  ]);
  const counts = new Map<string, Partial<Record<ApplicationStatus, number>>>();
  for (const a of (apps.data ?? []) as unknown as { opportunity_id: string; status: ApplicationStatus }[]) {
    const c = counts.get(a.opportunity_id) ?? {};
    c[a.status] = (c[a.status] ?? 0) + 1;
    counts.set(a.opportunity_id, c);
  }
  return ((opps.data ?? []) as Opportunity[]).map((o) => {
    const c = counts.get(o.id) ?? {};
    return { ...o, counts: c, total: Object.values(c).reduce((n, v) => n + (v ?? 0), 0) };
  });
}

export async function getOrgOpportunity(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await createClient();
  const { data } = await db
    .from("opportunities")
    .select("*, opportunity_skills(importance, skill:skills(id, name))")
    .eq("id", id)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!data) return null;
  const { opportunity_skills, ...o } = data as unknown as Opportunity & {
    opportunity_skills: { importance: "required" | "nice"; skill: { id: string; name: string } }[];
  };
  return {
    opportunity: o as Opportunity,
    skills: opportunity_skills.map((s): OpportunitySkill => ({ skill_id: s.skill.id, name: s.skill.name, importance: s.importance })),
  };
}

export type PipelineCard = Pick<Application, "id" | "status" | "created_at" | "updated_at"> & {
  applicant: { username: string; display_name: string | null; headline: string | null; skills: number; projects: number };
  opportunity: { id: string; title: string };
};

export async function getPipeline(orgId: string, opportunityId?: string | null): Promise<PipelineCard[]> {
  const db = await createClient();
  let q = db
    .from("applications")
    .select("id, status, created_at, updated_at, snapshot, opportunity:opportunities!inner(id, title, org_id)")
    .eq("opportunity.org_id", orgId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (opportunityId) q = q.eq("opportunity_id", opportunityId);
  const { data } = await q;
  return ((data ?? []) as unknown as (Application & { opportunity: { id: string; title: string } })[]).map((a) => ({
    id: a.id,
    status: a.status,
    created_at: a.created_at,
    updated_at: a.updated_at,
    opportunity: { id: a.opportunity.id, title: a.opportunity.title },
    applicant: {
      username: a.snapshot.profile?.username ?? "unknown",
      display_name: a.snapshot.profile?.display_name ?? null,
      headline: a.snapshot.profile?.headline ?? null,
      skills: a.snapshot.skills.length,
      projects: a.snapshot.projects.length,
    },
  }));
}

export async function getTeamApplication(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await createClient();
  const { data } = await db
    .from("applications")
    .select("*, opportunity:opportunities!inner(id, title, org_id, opportunity_skills(importance, skill:skills(id, name)))")
    .eq("id", id)
    .eq("opportunity.org_id", orgId)
    .maybeSingle();
  if (!data) return null;
  const [notes, messages, team] = await Promise.all([
    db.from("application_notes").select("id, body, created_at, author_id").eq("application_id", id).order("created_at"),
    db.from("application_messages").select("*").eq("application_id", id).order("created_at"),
    getTeam(orgId),
  ]);
  const a = data as unknown as Application & {
    opportunity: { id: string; title: string; opportunity_skills: { importance: "required" | "nice"; skill: { id: string; name: string } }[] };
  };
  return {
    application: a,
    skills: a.opportunity.opportunity_skills.map((s): OpportunitySkill => ({ skill_id: s.skill.id, name: s.skill.name, importance: s.importance })),
    notes: (notes.data ?? []) as { id: string; body: string; created_at: string; author_id: string | null }[],
    messages: (messages.data ?? []) as ThreadMessage[],
    team,
  };
}

export type TeamMember = { user_id: string; role: OrgMember["role"] | "invited"; added_at: string; username: string | null; display_name: string | null };

/** The organisation's team. Names come from a security-definer lookup limited to members of the caller's own org. */
export async function getTeam(orgId: string): Promise<TeamMember[]> {
  const db = await createClient();
  const { data } = await db.rpc("org_team", { o: orgId });
  return (data ?? []) as TeamMember[];
}

/* ── Talent discovery ─────────────────────────────────────────────────── */

export type TalentResult = ReturnType<typeof rankCandidates>[number] & {
  display_name: string | null;
  headline: string | null;
  avatar_path: string | null;
  open_to_work: boolean;
  saved: boolean;
};

/**
 * Finds public profiles that show the searched skills. Only public skills on
 * public profiles are readable (RLS), and ranking reads nothing but skills,
 * evidence levels and related published projects.
 */
export async function searchTalent(orgId: string, query: QuerySkill[], min: EvidenceLevel, openOnly: boolean): Promise<TalentResult[]> {
  if (!query.length) return [];
  const db = await createClient();
  const ids = query.map((q) => q.skill_id);
  const { data: skillRows } = await db.from("user_skills").select("user_id, skill_id, evidence_level").in("skill_id", ids).limit(2000);
  const byUser = new Map<string, Candidate["skills"]>();
  for (const r of (skillRows ?? []) as { user_id: string; skill_id: string; evidence_level: EvidenceLevel }[]) {
    const list = byUser.get(r.user_id) ?? [];
    list.push({ skill_id: r.skill_id, evidence_level: r.evidence_level });
    byUser.set(r.user_id, list);
  }
  const userIds = [...byUser.keys()].slice(0, 500);
  if (!userIds.length) return [];

  let profileQ = db.from("profiles").select("id, username, display_name, headline, avatar_path, open_to_work").in("id", userIds);
  if (openOnly) profileQ = profileQ.eq("open_to_work", true);
  const [profiles, projects, saved] = await Promise.all([
    profileQ,
    db
      .from("project_skills")
      .select("project_id, skill_id, project:projects!inner(owner_id, status)")
      .in("skill_id", ids)
      .in("project.owner_id", userIds)
      .eq("project.status", "published"),
    db.from("saved_candidates").select("user_id").eq("org_id", orgId),
  ]);
  const projectSets = new Map<string, Set<string>>();
  for (const p of (projects.data ?? []) as unknown as { project_id: string; project: { owner_id: string } }[]) {
    const set = projectSets.get(p.project.owner_id) ?? new Set();
    set.add(p.project_id);
    projectSets.set(p.project.owner_id, set);
  }
  const people = (profiles.data ?? []) as { id: string; username: string; display_name: string | null; headline: string | null; avatar_path: string | null; open_to_work: boolean }[];
  const info = new Map(people.map((p) => [p.id, p]));
  const savedIds = new Set((saved.data ?? []).map((s) => s.user_id as string));

  // Ranking input is deliberately narrow: id, username (tie-break only), skills, project count.
  const ranked = rankCandidates(
    query,
    people.map((p) => ({ user_id: p.id, username: p.username, skills: byUser.get(p.id) ?? [], projects_with_skills: projectSets.get(p.id)?.size ?? 0 })),
    min,
  );
  return ranked.slice(0, 60).map((r) => {
    const p = info.get(r.user_id)!;
    return { ...r, display_name: p.display_name, headline: p.headline, avatar_path: p.avatar_path, open_to_work: p.open_to_work, saved: savedIds.has(r.user_id) };
  });
}

export async function getSavedCandidates(orgId: string) {
  const db = await createClient();
  const { data } = await db
    .from("saved_candidates")
    .select("user_id, note, created_at, profile:profiles!saved_candidates_user_id_fkey(username, display_name, headline, avatar_path)")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  // A saved person who later makes their profile private drops out of this join (RLS), as they should.
  return ((data ?? []) as unknown as {
    user_id: string; note: string | null; created_at: string;
    profile: { username: string; display_name: string | null; headline: string | null; avatar_path: string | null } | null;
  }[]).filter((r) => r.profile);
}

/** Seats the organisation may fill: 5 on early access, or the number paid for on Studio. Mirrors org_seat_limit() in the database. */
export async function getSeatLimit(org: Pick<Organization, "id" | "plan">): Promise<number | null> {
  if (org.plan !== "studio") return 5;
  const db = await createClient();
  const { data } = await db
    .from("subscriptions")
    .select("quantity")
    .eq("org_id", org.id)
    .in("status", ["active", "trialing", "past_due"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.quantity as number | undefined) ?? null;
}
