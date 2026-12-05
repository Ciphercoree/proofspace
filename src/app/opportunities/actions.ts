"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation/common";
import { kickEmails } from "@/lib/notify/kick";

const uuid = z.string().uuid();

/** Known database refusals, in words a person can act on. Anything else stays generic. */
const APPLY_ERRORS: Record<string, string> = {
  "this opportunity is not open": "This opportunity isn’t accepting applications.",
  "the deadline has passed": "The deadline for this opportunity has passed.",
  "you cannot apply to your own organization": "You can’t apply to an opportunity from your own organisation.",
  "finish setting up your profile first": "Finish setting up your profile before applying.",
};

export async function applyToOpportunity(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireMember();
  const id = uuid.safeParse(fd.get("opportunity_id"));
  if (!id.success) return { message: "That opportunity isn’t available." };
  const note = String(fd.get("cover_note") ?? "").trim();
  if (note.length > 3000) return { message: "Keep your note to 3,000 characters or fewer.", fields: { cover_note: "Too long." } };
  if (fd.get("consent") !== "on") {
    return { message: "Confirm that you’re happy to share your profile with this organisation.", fields: { consent: "Required." } };
  }
  const limit = rateLimit(`apply:${user.id}`, 20, 24 * 60 * 60_000);
  if (!limit.ok) return { message: "You’ve sent a lot of applications today. Try again tomorrow." };

  const db = await createClient();
  // The database builds the snapshot from your real records and checks every rule again.
  const { error } = await db.rpc("apply_to_opportunity", { opp: id.data, note: note || null });
  if (error) {
    if (error.code === "23505") return { message: "You’ve already applied to this opportunity." };
    return { message: APPLY_ERRORS[error.message] ?? "We couldn’t send your application. Please try again." };
  }
  kickEmails();
  refresh();
  return { ok: true, message: "Application sent. You can follow it in your dashboard." };
}

export async function toggleSaved(fd: FormData) {
  const { user } = await requireMember();
  const id = uuid.parse(fd.get("opportunity_id"));
  const db = await createClient();
  if (fd.get("saved") === "1") {
    await db.from("saved_opportunities").delete().eq("user_id", user.id).eq("opportunity_id", id);
  } else {
    await db.from("saved_opportunities").insert({ user_id: user.id, opportunity_id: id });
  }
  refresh();
}
