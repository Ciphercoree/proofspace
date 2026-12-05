"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { REACTION_KEYS, REPORT_REASON_KEYS, REPORT_TARGETS } from "@/lib/community";
import { kickEmails } from "@/lib/notify/kick";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation/common";

/**
 * Community actions. Each re-checks the session; RLS decides who may follow,
 * comment, react or report (public work only, onboarded members only, never
 * across a block), so a forged form can't do more than the UI offers.
 */

const uuid = z.string().uuid();

export async function follow(fd: FormData) {
  const { user } = await requireMember();
  const id = uuid.safeParse(fd.get("user_id"));
  if (!id.success || id.data === user.id) return;
  if (!rateLimit(`follow:${user.id}`, 60, 60 * 60_000).ok) return;
  const db = await createClient();
  const { error } = await db.from("follows").insert({ follower_id: user.id, followee_id: id.data });
  if (!error) kickEmails();
  refresh();
}

export async function unfollow(fd: FormData) {
  const { user } = await requireMember();
  const id = uuid.safeParse(fd.get("user_id"));
  if (!id.success) return;
  const db = await createClient();
  await db.from("follows").delete().eq("follower_id", user.id).eq("followee_id", id.data);
  refresh();
}

/** Stops someone following you. They aren't told. */
export async function removeFollower(fd: FormData) {
  const { user } = await requireMember();
  const id = uuid.safeParse(fd.get("user_id"));
  if (!id.success) return;
  const db = await createClient();
  await db.from("follows").delete().eq("follower_id", id.data).eq("followee_id", user.id);
  refresh();
}

/** Blocks a member: removes follows both ways and their reactions to your work. They aren't told. */
export async function block(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.safeParse(fd.get("user_id"));
  if (!id.success || id.data === user.id) return;
  const db = await createClient();
  await db.from("blocks").insert({ blocker_id: user.id, blocked_id: id.data });
  if (profile.username) updateTag(`profile:${profile.username}`);
  refresh();
}

export async function unblock(fd: FormData) {
  const { user } = await requireMember();
  const id = uuid.safeParse(fd.get("user_id"));
  if (!id.success) return;
  const db = await createClient();
  await db.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_id", id.data);
  refresh();
}

const reportSchema = z.object({
  target_type: z.enum(REPORT_TARGETS as [string, ...string[]]),
  target_id: uuid,
  reason: z.enum(REPORT_REASON_KEYS as [string, ...string[]], { message: "Choose a reason." }),
  details: z.string().trim().max(1000, "Keep it under 1,000 characters.").optional(),
});

/** Sends a report to the PROOFSPACE moderators. The reported person isn't told who reported them. */
export async function report(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireMember();
  const parsed = reportSchema.safeParse({
    target_type: fd.get("target_type"),
    target_id: fd.get("target_id"),
    reason: fd.get("reason"),
    details: fd.get("details") ?? undefined,
  });
  if (!parsed.success) return { fields: { reason: "Choose a reason." } };
  if (!rateLimit(`report:${user.id}`, 20, 60 * 60_000).ok) return { message: "Too many reports in a short time. Please try again later." };
  const db = await createClient();
  const { error } = await db.from("reports").insert({ reporter_id: user.id, ...parsed.data, details: parsed.data.details || null });
  if (error?.code === "23505") return { ok: true, message: "You’ve already reported this. Moderators will look at it." };
  if (error) return { message: error.hint === "rate_limited" ? "Too many reports in a short time. Please try again later." : "We couldn’t send that report. Please try again." };
  return { ok: true, message: "Thanks. A moderator will review it. We don’t tell the person who reported them." };
}

const commentSchema = z.string().trim().min(1, "Write something first.").max(2000, "Keep comments under 2,000 characters.");

export async function addComment(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireMember();
  const projectId = uuid.safeParse(fd.get("project_id"));
  const body = commentSchema.safeParse(fd.get("body"));
  if (!projectId.success) return { message: "That project isn’t available." };
  if (!body.success) return { fields: { body: body.error.issues[0].message } };
  if (!rateLimit(`comment:${user.id}`, 20, 10 * 60_000).ok) return { message: "You’re commenting very quickly. Please wait a few minutes." };
  const db = await createClient();
  const { error } = await db.from("project_comments").insert({ project_id: projectId.data, author_id: user.id, body: body.data });
  if (error) return { message: error.hint === "rate_limited" ? "You’re commenting very quickly. Please wait a few minutes." : "You can’t comment on this project." };
  kickEmails();
  refresh();
  return { ok: true, message: "Comment posted." };
}

/** Deletes a comment. RLS lets authors delete theirs and project owners delete any on their work. */
export async function deleteComment(fd: FormData) {
  await requireMember();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  const db = await createClient();
  await db.from("project_comments").delete().eq("id", id.data);
  refresh();
}

export async function toggleReaction(fd: FormData) {
  const { user } = await requireMember();
  const projectId = uuid.safeParse(fd.get("project_id"));
  const kind = z.enum(REACTION_KEYS as [string, ...string[]]).safeParse(fd.get("kind"));
  if (!projectId.success || !kind.success) return;
  if (!rateLimit(`react:${user.id}`, 120, 60 * 60_000).ok) return;
  const db = await createClient();
  if (fd.get("on") === "1") {
    await db.from("project_reactions").delete().eq("project_id", projectId.data).eq("user_id", user.id).eq("kind", kind.data);
  } else {
    await db.from("project_reactions").insert({ project_id: projectId.data, user_id: user.id, kind: kind.data });
  }
  refresh();
}
