import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Collaborator, Profile, Project, ProjectAsset, Skill, UserSkill } from "@/lib/db/types";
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
  const covers = await signCovers(db, projectRows.map((p) => p.cover_path));
  return {
    profile: profile as PublicProfile,
    skills: (skills.data ?? []) as unknown as (Pick<UserSkill, "id" | "proficiency" | "evidence_level" | "updated_at"> & { skill: Skill })[],
    projects: projectRows.map((p) => ({ ...p, cover_url: p.cover_path ? covers.get(p.cover_path) ?? null : null })),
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
