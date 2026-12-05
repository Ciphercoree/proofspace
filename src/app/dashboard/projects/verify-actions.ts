"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fileMatches, parseRepo, rawFileUrl, repoCheckStillApplies } from "@/lib/verification/github";

const uuid = z.string().uuid();
const back = (projectId: string, result: string) => redirect(`/dashboard/projects/${projectId}?verify=${result}#repository`);

/** Starts a repository-control check: the database issues the code and records the repository link. */
export async function requestRepoCheck(fd: FormData) {
  const { user } = await requireMember();
  const projectId = uuid.safeParse(fd.get("project_id"));
  if (!projectId.success) return;
  if (!rateLimit(`repo-request:${user.id}`, 10, 60 * 60_000).ok) back(projectId.data, "slow");
  const db = await createClient();
  // Any earlier open check for this project is replaced, so a changed repo link gets a fresh code.
  await db.from("verifications").delete().eq("project_id", projectId.data).eq("method", "github_repo").eq("status", "pending");
  const { error } = await db
    .from("verifications")
    .insert({ user_id: user.id, method: "github_repo", project_id: projectId.data, title: "Repository control" });
  back(projectId.data, error ? (error.message.includes("GitHub repository link") ? "norepo" : "error") : "started");
}

/** Fetches the code file from GitHub and, only if it matches exactly, records the check as verified. */
export async function runRepoCheck(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  const db = await createClient();
  const { data: v } = await db
    .from("verifications")
    .select("id, project_id, challenge, evidence_ref, status, project:projects!inner(repo_url, owner_id)")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .eq("method", "github_repo")
    .maybeSingle();
  const row = v as unknown as { id: string; project_id: string; challenge: string | null; evidence_ref: string | null; status: string; project: { repo_url: string | null; owner_id: string } } | null;
  if (!row || row.status !== "pending" || !row.challenge || row.project.owner_id !== user.id) return;
  if (!rateLimit(`repo-check:${user.id}`, 20, 60 * 60_000).ok) back(row.project_id, "slow");
  if (!repoCheckStillApplies(row.evidence_ref, row.project.repo_url)) back(row.project_id, "changed");
  const repo = parseRepo(row.evidence_ref);
  if (!repo) back(row.project_id, "norepo");

  let content: string | null = null;
  try {
    const res = await fetch(rawFileUrl(repo!), { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(8000) });
    if (res.ok && new URL(res.url).hostname === "raw.githubusercontent.com") content = (await res.text()).slice(0, 500);
  } catch {
    content = null;
  }
  if (content === null) back(row.project_id, "missing");
  if (!fileMatches(content!, row.challenge)) back(row.project_id, "nomatch");

  const admin = supabaseAdmin();
  if (!admin) back(row.project_id, "error");
  const { error } = await admin!
    .from("verifications")
    .update({ status: "verified", decided_at: new Date().toISOString(), issuer_name: "PROOFSPACE" })
    .eq("id", row.id)
    .eq("status", "pending");
  if (!error && profile.username) updateTag(`profile:${profile.username}`);
  updateTag("verifications");
  back(row.project_id, error ? "error" : "verified");
}

/** Removes a repository record. The subject may always remove records about themselves. */
export async function removeRepoCheck(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.safeParse(fd.get("id"));
  const projectId = uuid.safeParse(fd.get("project_id"));
  if (!id.success || !projectId.success) return;
  const db = await createClient();
  await db.from("verifications").delete().eq("id", id.data).eq("user_id", user.id).eq("method", "github_repo");
  if (profile.username) updateTag(`profile:${profile.username}`);
  updateTag("verifications");
  back(projectId.data, "removed");
}
