import "server-only";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation/common";
import { kickEmails } from "@/lib/notify/kick";

const schema = z.object({
  application_id: z.string().uuid(),
  body: z.string().trim().min(1, "Write a message first.").max(2000, "Keep messages to 2,000 characters."),
});

/**
 * Posts to an application's thread. Used by both the applicant and the hiring
 * team; RLS decides who may post, and the sender is always the signed-in user.
 */
export async function postMessage(fd: FormData): Promise<FormState> {
  const { user } = await requireMember();
  const parsed = schema.safeParse({ application_id: fd.get("application_id"), body: fd.get("body") });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Check your message.", fields: { body: parsed.error.issues[0]?.message ?? "" } };
  if (!rateLimit(`msg:${user.id}`, 60, 60 * 60_000).ok) return { message: "You’re sending messages very quickly. Try again shortly." };
  const db = await createClient();
  const { error } = await db.from("application_messages").insert({ application_id: parsed.data.application_id, sender_id: user.id, body: parsed.data.body });
  if (error) return { message: "We couldn’t send that message." };
  kickEmails();
  refresh();
  return { ok: true, message: "Sent." };
}
