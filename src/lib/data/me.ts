import "server-only";
import type { Collaborator, Project, ProjectAsset, Skill, UserSkill } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/auth/dal";

/**
 * The signed-in member's own data. Each getter resolves the user itself, so
 * a caller can never ask for someone else's rows (and RLS would refuse anyway).
 */

export async function getMySkills(): Promise<(UserSkill & { skill: Skill })[]> {
  const { user } = await requireMember();
  const db = await createClient();
  const { data } = await db
    .from("user_skills")
    .select("*, skill:skills(id, slug, name, category_id)")
    .eq("user_id", user.id)
    .order("created_at");
  return (data ?? []) as (UserSkill & { skill: Skill })[];
}

export async function getMyProjects(): Promise<(Project & { skill_count: number; asset_count: number })[]> {
  const { user } = await requireMember();
  const db = await createClient();
  const { data } = await db
    .from("projects")
    .select("*, project_skills(count), project_assets(count)")
    .eq("owner_id", user.id)
    .order("updated_at", { ascending: false });
  return ((data ?? []) as (Project & { project_skills: { count: number }[]; project_assets: { count: number }[] })[]).map(
    ({ project_skills, project_assets, ...p }) => ({
      ...p,
      skill_count: project_skills?.[0]?.count ?? 0,
      asset_count: project_assets?.[0]?.count ?? 0,
    }),
  );
}

export async function getMyProject(id: string) {
  const { user } = await requireMember();
  const db = await createClient();
  const { data: project } = await db.from("projects").select("*").eq("id", id).eq("owner_id", user.id).maybeSingle();
  if (!project) return null;
  const [skills, assets, collaborators] = await Promise.all([
    db.from("project_skills").select("skill:skills(id, slug, name, category_id)").eq("project_id", id),
    db.from("project_assets").select("*").eq("project_id", id).order("created_at"),
    db.rpc("project_collaborator_list", { p: id }),
  ]);
  const assetRows = (assets.data ?? []) as ProjectAsset[];
  const signed = assetRows.length
    ? await db.storage.from("project-media").createSignedUrls(assetRows.map((a) => a.storage_path), 60 * 60)
    : { data: [] };
  const urls = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));
  return {
    project: project as Project,
    skills: ((skills.data ?? []) as unknown as { skill: Skill }[]).map((r) => r.skill),
    assets: assetRows.map((a) => ({ ...a, url: urls.get(a.storage_path) ?? null })),
    collaborators: (collaborators.data ?? []) as Collaborator[],
  };
}

/** Projects other people have invited me to. */
export async function getMyInvitations() {
  const { user } = await requireMember();
  const db = await createClient();
  const { data } = await db
    .from("project_collaborators")
    .select("project_id, role, status, project:projects(id, title, owner_id)")
    .eq("user_id", user.id)
    .eq("status", "invited");
  return (data ?? []) as unknown as { project_id: string; role: string | null; status: string; project: { id: string; title: string } | null }[];
}
