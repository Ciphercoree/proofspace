import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Rubric } from "@/lib/assessment/rubric";
import type { AssessmentRow, Collaborator, Profile, Project, ProjectAsset, Skill, SkillCategory, UserSkill, Verification } from "@/lib/db/types";
import { buildGraph } from "@/lib/graph/build";
import { repoCheckStillApplies } from "@/lib/verification/github";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/server";

/**
 * Public, cacheable reads using an anonymous client, so they can only ever
 * see what RLS allows anyone to see. Tagged so owner edits refresh them.
 */

export type PublicProfile = Pick<
  Profile,
  "id" | "username" | "display_name" | "headline" | "bio" | "location" | "website" | "github_username" | "avatar_path" | "account_type" | "open_to_work" | "created_at"
>;
const PROFILE_FIELDS = "id, username, display_name, headline, bio, location, website, github_username, avatar_path, account_type, open_to_work, created_at";

export async function getPublicProfile(username: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`profile:${username.toLowerCase()}`);
  if (!supabaseConfigured) return null;
  const db = createPublicClient();
  const { data: profile } = await db.from("profiles").select(PROFILE_FIELDS).eq("username", username.toLowerCase()).maybeSingle();
  if (!profile) return null;
  const [skills, projects] = await Promise.all([
    db.from("user_skills").select("id, proficiency, evidence_level, updated_at, skill:skills(id, slug, name, category_id)").eq("user_id", profile.id).order("created_at"),
    db
      .from("projects")
      .select("id, slug, title, summary, technologies, cover_path, published_at, project_skills(skill_id)")
      .eq("owner_id", profile.id)
      .eq("status", "published")
      .order("published_at", { ascending: false }),
  ]);
  const projectRows = (projects.data ?? []) as unknown as (Pick<Project, "id" | "slug" | "title" | "summary" | "technologies" | "cover_path" | "published_at"> & { project_skills: { skill_id: string }[] })[];
  const skillRows = (skills.data ?? []) as unknown as (Pick<UserSkill, "id" | "proficiency" | "evidence_level" | "updated_at"> & { skill: Skill })[];
  const usIds = skillRows.map((s) => s.id);
  const skillIds = skillRows.map((s) => s.skill.id);

  // Everything below is limited by RLS to what is public.
  const [covers, cats, evidence, assessments, relations, rubrics] = await Promise.all([
    signCovers(db, projectRows.map((p) => p.cover_path)),
    db.from("skill_categories").select("id, slug, name, sort"),
    usIds.length ? db.from("skill_evidence").select("user_skill_id, kind").in("user_skill_id", usIds) : Promise.resolve({ data: [] }),
    usIds.length
      ? db.from("assessments").select("*").in("user_skill_id", usIds).eq("status", "completed").order("completed_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    skillIds.length
      ? db
          .from("skill_relations")
          .select("skill_id, related_id, a:skills!skill_relations_skill_id_fkey(name), b:skills!skill_relations_related_id_fkey(name)")
          .or(`skill_id.in.(${skillIds.join(",")}),related_id.in.(${skillIds.join(",")})`)
      : Promise.resolve({ data: [] }),
    db.from("assessment_rubrics").select("id, slug, version, title, description, criteria"),
  ]);
  const catName = new Map(((cats.data ?? []) as SkillCategory[]).map((c) => [c.id, c.name]));
  const latest = new Map<string, AssessmentRow>();
  for (const a of (assessments.data ?? []) as AssessmentRow[]) if (!latest.has(a.user_skill_id)) latest.set(a.user_skill_id, a);
  const evidenceCounts: Record<string, number> = {};
  for (const e of (evidence.data ?? []) as { user_skill_id: string; kind: string }[]) evidenceCounts[e.user_skill_id] = (evidenceCounts[e.user_skill_id] ?? 0) + 1;

  const graph = buildGraph({
    skills: skillRows.map((s) => ({
      id: s.id, skill_id: s.skill.id, name: s.skill.name, category: s.skill.category_id ? catName.get(s.skill.category_id) ?? null : null,
      proficiency: s.proficiency, evidence_level: s.evidence_level, updated_at: s.updated_at,
    })),
    projectSkills: projectRows.flatMap((p) => p.project_skills.map((ps) => ({ project_id: p.id, skill_id: ps.skill_id, title: p.title, href: `/u/${profile.username}/${p.slug}` }))),
    evidenceCounts,
    assessments: Object.fromEntries(
      [...latest].filter(([, a]) => a.overall_level).map(([id, a]) => [id, { level: a.overall_level!, sufficiency: a.sufficiency!, completed_at: a.completed_at! }]),
    ),
    relations: ((relations.data ?? []) as unknown as { skill_id: string; related_id: string; a: { name: string }; b: { name: string } }[]).map((r) => ({
      a: r.skill_id, b: r.related_id, a_name: r.a.name, b_name: r.b.name,
    })),
  });

  return {
    profile: profile as PublicProfile,
    skills: skillRows,
    projects: projectRows.map((p) => ({ ...p, cover_url: p.cover_path ? covers.get(p.cover_path) ?? null : null })),
    graph,
    assessments: Object.fromEntries(latest) as Record<string, AssessmentRow>,
    rubrics: Object.fromEntries(((rubrics.data ?? []) as Rubric[]).map((r) => [r.id, r])) as Record<string, Rubric>,
  };
}

export async function getPublicProject(username: string, slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`profile:${username.toLowerCase()}`);
  if (!supabaseConfigured) return null;
  const db = createPublicClient();
  const { data: owner } = await db.from("profiles").select(PROFILE_FIELDS).eq("username", username.toLowerCase()).maybeSingle();
  if (!owner) return null;
  const { data: project } = await db.from("projects").select("*").eq("owner_id", owner.id).eq("slug", slug).eq("status", "published").maybeSingle();
  if (!project) return null;
  const [skills, assets, collaborators] = await Promise.all([
    db.from("project_skills").select("skill:skills(id, slug, name, category_id)").eq("project_id", project.id),
    db.from("project_assets").select("*").eq("project_id", project.id).order("created_at"),
    db.rpc("project_collaborator_list", { p: project.id }),
  ]);
  const assetRows = (assets.data ?? []) as ProjectAsset[];
  const urls = await signCovers(db, [project.cover_path, ...assetRows.map((a) => a.storage_path)]);
  return {
    owner: owner as PublicProfile,
    project: { ...(project as Project), cover_url: project.cover_path ? urls.get(project.cover_path) ?? null : null },
    skills: ((skills.data ?? []) as unknown as { skill: Skill }[]).map((r) => r.skill),
    assets: assetRows.map((a) => ({ ...a, url: urls.get(a.storage_path) ?? null })),
    collaborators: ((collaborators.data ?? []) as Collaborator[]).filter((c) => c.status === "accepted"),
  };
}

export async function listPublicProfiles(limit = 48) {
  "use cache";
  cacheLife("minutes");
  cacheTag("talent");
  if (!supabaseConfigured) return [];
  const db = createPublicClient();
  const { data } = await db
    .from("profiles")
    .select(`${PROFILE_FIELDS}, user_skills(evidence_level, skill:skills(name))`)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as unknown as (PublicProfile & { user_skills: { evidence_level: UserSkill["evidence_level"]; skill: { name: string } }[] })[];
}

export async function listPublicProjects(limit = 48) {
  "use cache";
  cacheLife("minutes");
  cacheTag("projects");
  if (!supabaseConfigured) return [];
  const db = createPublicClient();
  const { data } = await db
    .from("projects")
    .select("id, slug, title, summary, technologies, cover_path, published_at, owner:profiles(username, display_name, avatar_path)")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(limit);
  const rows = (data ?? []) as unknown as (Pick<Project, "id" | "slug" | "title" | "summary" | "technologies" | "cover_path" | "published_at"> & {
    owner: { username: string; display_name: string | null; avatar_path: string | null } | null;
  })[];
  // RLS already hides projects of private profiles; drop any orphan rows defensively.
  const visible = rows.filter((r) => r.owner?.username);
  const covers = await signCovers(db, visible.map((r) => r.cover_path));
  return visible.map((r) => ({ ...r, cover_url: r.cover_path ? covers.get(r.cover_path) ?? null : null }));
}

/** Signed URLs for project media. They last a day; the cache above refreshes well before that. */
async function signCovers(db: ReturnType<typeof createPublicClient>, paths: (string | null)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (!list.length) return new Map<string, string>();
  const { data } = await db.storage.from("project-media").createSignedUrls(list, 60 * 60 * 24);
  return new Map((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path as string, d.signedUrl]));
}

export type PublicVerification = Pick<
  Verification,
  "id" | "method" | "title" | "summary" | "project_id" | "skill_id" | "issuer_org_id" | "issuer_name" | "evidence_ref" | "decided_at" | "expires_at"
> & {
  issuer_org: { slug: string; name: string; verified_at: string | null } | null;
  skill: { name: string } | null;
  project: { slug: string; title: string; repo_url: string | null } | null;
};

/**
 * Active verification records about a member. RLS returns only verified,
 * unrevoked, unexpired records on public profiles, public projects and public skills.
 */
export async function getPublicVerifications(userId: string): Promise<PublicVerification[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("verifications");
  if (!supabaseConfigured) return [];
  const db = createPublicClient();
  const { data } = await db
    .from("verifications")
    .select("id, method, title, summary, project_id, skill_id, issuer_org_id, issuer_name, evidence_ref, decided_at, expires_at, issuer_org:organizations(slug, name, verified_at), skill:skills(name), project:projects(slug, title, repo_url)")
    .eq("user_id", userId)
    .eq("status", "verified")
    .order("decided_at", { ascending: false })
    .limit(100);
  // A repository check only counts while the project still links to the repository that was checked.
  return ((data ?? []) as unknown as PublicVerification[]).filter(
    (v) => v.method !== "github_repo" || (v.project && repoCheckStillApplies(v.evidence_ref, v.project.repo_url)),
  );
}
