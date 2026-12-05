"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const uuid = z.string().uuid();

function invalidate(username: string | null) {
  if (username) updateTag(`profile:${username}`);
  updateTag("verifications");
  refresh();
}

/** Accepts or declines a credential an organisation offered. The database records when. */
export async function answerCredential(fd: FormData) {
  const { user, profile } = await requireMember("/dashboard/credentials");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  const status = fd.get("answer") === "accept" ? "verified" : "rejected";
  const db = await createClient();
  await db.from("verifications").update({ status }).eq("id", id.data).eq("user_id", user.id).eq("method", "org_credential").eq("status", "pending");
  invalidate(profile.username);
}

/** Removes any record about the member from PROOFSPACE. Their evidence levels are recomputed. */
export async function removeRecord(fd: FormData) {
  const { user, profile } = await requireMember("/dashboard/credentials");
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  const db = await createClient();
  await db.from("verifications").delete().eq("id", id.data).eq("user_id", user.id);
  invalidate(profile.username);
}
