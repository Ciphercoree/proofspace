"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { postMessage } from "@/lib/messages";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation/common";
import { kickEmails } from "@/lib/notify/kick";

const uuid = z.string().uuid();

export async function withdrawApplication(fd: FormData) {
  const { user } = await requireMember();
  const id = uuid.parse(fd.get("id"));
  const db = await createClient();
  // The database only lets the applicant change their own application, and only to "withdrawn".
  await db.from("applications").update({ status: "withdrawn" }).eq("id", id).eq("applicant_id", user.id);
  kickEmails();
  refresh();
}

export async function sendApplicantMessage(_: FormState, fd: FormData): Promise<FormState> {
  return postMessage(fd);
}

export async function dismissInvite(fd: FormData) {
  const { user } = await requireMember();
  const id = uuid.parse(fd.get("id"));
  const db = await createClient();
  await db.from("opportunity_invites").delete().eq("id", id).eq("user_id", user.id);
  refresh();
}

export async function unsaveOpportunity(fd: FormData) {
  const { user } = await requireMember();
  const id = uuid.parse(fd.get("opportunity_id"));
  const db = await createClient();
  await db.from("saved_opportunities").delete().eq("user_id", user.id).eq("opportunity_id", id);
  refresh();
}
