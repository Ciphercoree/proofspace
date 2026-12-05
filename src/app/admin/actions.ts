"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { kickEmails } from "@/lib/notify/kick";

/**
 * Staff actions. Each starts with requireAdmin(), which re-reads the role from
 * the database, and only then uses the service-role client.
 */

const uuid = z.string().uuid();
const note = z.string().trim().max(1000);

export async function resolveReport(fd: FormData) {
  const { user, admin } = await requireAdmin();
  const id = uuid.safeParse(fd.get("id"));
  const status = z.enum(["actioned", "dismissed"]).safeParse(fd.get("status"));
  const resolution = note.safeParse(fd.get("resolution") ?? "");
  if (!id.success || !status.success) return;
  await admin
    .from("reports")
    .update({ status: status.data, resolution: resolution.success && resolution.data ? resolution.data : null, resolved_by: user.id, resolved_at: new Date().toISOString() })
    .eq("id", id.data);
  refresh();
}

/** Hides a reported comment from everyone but its author and the project owner, and closes the report. */
export async function hideComment(fd: FormData) {
  const { user, admin } = await requireAdmin();
  const reportId = uuid.safeParse(fd.get("report_id"));
  const commentId = uuid.safeParse(fd.get("comment_id"));
  const reason = z.string().trim().min(3).max(300).safeParse(fd.get("reason"));
  if (!reportId.success || !commentId.success) return;
  const why = reason.success ? reason.data : "Removed by a moderator.";
  await admin.from("project_comments").update({ hidden_at: new Date().toISOString(), hidden_reason: why }).eq("id", commentId.data);
  await admin
    .from("reports")
    .update({ status: "actioned", resolution: `Comment hidden: ${why}`, resolved_by: user.id, resolved_at: new Date().toISOString() })
    .eq("target_type", "comment")
    .eq("target_id", commentId.data)
    .eq("status", "open");
  refresh();
}

/** Returns a reported project to draft, so it leaves public pages until the owner republishes it. */
export async function unpublishProject(fd: FormData) {
  const { user, admin } = await requireAdmin();
  const projectId = uuid.safeParse(fd.get("project_id"));
  const reason = z.string().trim().min(3).max(300).safeParse(fd.get("reason"));
  if (!projectId.success) return;
  const { data } = await admin.from("projects").update({ status: "draft" }).eq("id", projectId.data).select("owner_id, owner:profiles(username)").maybeSingle();
  await admin
    .from("reports")
    .update({ status: "actioned", resolution: `Project unpublished${reason.success ? `: ${reason.data}` : ""}`, resolved_by: user.id, resolved_at: new Date().toISOString() })
    .eq("target_type", "project")
    .eq("target_id", projectId.data)
    .eq("status", "open");
  const owner = (data as unknown as { owner: { username: string | null } | null } | null)?.owner;
  if (owner?.username) updateTag(`profile:${owner.username.toLowerCase()}`);
  updateTag("projects");
  refresh();
}

/** Records a human reviewer's decision. The judgement is shown on the record, so it has to be written. */
export async function decideReview(fd: FormData) {
  const { user, profile, admin } = await requireAdmin();
  const id = uuid.safeParse(fd.get("id"));
  const decision = z.enum(["verified", "rejected"]).safeParse(fd.get("decision"));
  const judgement = z.string().trim().min(40, "Write at least a few sentences.").max(2000).safeParse(fd.get("judgement"));
  if (!id.success || !decision.success || !judgement.success) return;
  const { data: v } = await admin.from("verifications").select("user_id, status, method").eq("id", id.data).maybeSingle();
  // Reviewers never decide on their own work.
  if (!v || v.method !== "human_review" || v.status !== "pending" || v.user_id === user.id) return;
  const reviewer = profile.display_name ?? profile.username ?? "PROOFSPACE reviewer";
  const { data: subject } = await admin.from("profiles").select("username").eq("id", v.user_id).maybeSingle();
  await admin
    .from("verifications")
    .update({
      status: decision.data,
      summary: judgement.data,
      decided_at: new Date().toISOString(),
      issuer_user_id: user.id,
      issuer_name: `${reviewer}, PROOFSPACE reviewer`,
    })
    .eq("id", id.data)
    .eq("status", "pending");
  if (subject?.username) updateTag(`profile:${String(subject.username).toLowerCase()}`);
  updateTag("verifications");
  kickEmails();
  refresh();
}

/** Sets or clears an organisation's verification, with the method used. */
export async function setOrgVerification(fd: FormData) {
  const { admin } = await requireAdmin();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  const clear = fd.get("clear") === "1";
  const method = z.enum(["domain", "registry", "documents"]).safeParse(fd.get("method"));
  const memo = z.string().trim().max(500).safeParse(fd.get("note") ?? "");
  if (!clear && !method.success) return;
  const { data } = await admin
    .from("organizations")
    .update(
      clear
        ? { verified_at: null, verification_method: null, verification_note: memo.success && memo.data ? memo.data : null }
        : { verified_at: new Date().toISOString(), verification_method: method.data, verification_note: memo.success && memo.data ? memo.data : null },
    )
    .eq("id", id.data)
    .select("slug")
    .maybeSingle();
  if (data?.slug) updateTag(`org:${data.slug}`);
  updateTag("opportunities");
  updateTag("verifications");
  refresh();
}
