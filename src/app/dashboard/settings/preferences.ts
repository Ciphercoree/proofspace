"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const FIELDS = ["email_enabled", "email_messages", "email_applications", "email_invitations", "email_verification", "email_community"] as const;

/** Saves email preferences. Unchecked boxes are simply absent from the form, so they become false. */
export async function saveEmailSettings(fd: FormData) {
  const { user } = await requireMember("/dashboard/settings");
  const values = Object.fromEntries(FIELDS.map((f) => [f, fd.get(f) === "on"])) as Record<(typeof FIELDS)[number], boolean>;
  const db = await createClient();
  // The row is created with the profile; upsert covers accounts made before Phase 5 ran.
  await db.from("notification_settings").upsert({ user_id: user.id, ...values }, { onConflict: "user_id" });
  refresh();
}

export async function unblockMember(fd: FormData) {
  const { user } = await requireMember("/dashboard/settings");
  const id = z.string().uuid().safeParse(fd.get("user_id"));
  if (!id.success) return;
  const db = await createClient();
  await db.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_id", id.data);
  refresh();
}
