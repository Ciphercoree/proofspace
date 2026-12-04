"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireMember } from "@/lib/auth/dal";
import { breachCount } from "@/lib/auth/pwned";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { zodFields, type FormState } from "@/lib/validation/common";
import { newPasswordSchema } from "@/lib/validation/auth";

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireMember();
  if (!rateLimit(`pw-change:${user.id}`, 5, 60 * 60_000).ok) return { message: "Too many attempts. Please try again later." };
  const parsed = newPasswordSchema.safeParse({ password: fd.get("password"), confirm: fd.get("confirm") });
  if (!parsed.success) return { fields: zodFields(parsed.error) };

  const db = await createClient();
  // Re-check the current password so a borrowed, signed-in session can't take over the account.
  const { error: authError } = await db.auth.signInWithPassword({ email: user.email, password: String(fd.get("current") ?? "") });
  if (authError) return { fields: { current: "That isn’t your current password." } };

  const seen = await breachCount(parsed.data.password);
  if (seen && seen > 0) return { fields: { password: `This password has appeared in ${seen.toLocaleString("en")} data breaches. Please choose another.` } };

  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error) return { message: error.code === "same_password" ? "Choose a password you haven’t used here before." : "We couldn’t change your password." };
  return { ok: true, message: "Password changed." };
}

export async function deleteAccount(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  if (String(fd.get("confirm") ?? "").trim().toLowerCase() !== (profile.username ?? "").toLowerCase()) {
    return { fields: { confirm: "Type your username exactly to confirm." } };
  }
  const admin = supabaseAdmin();
  if (!admin) return { message: "Account deletion isn’t configured on this deployment. Please contact us and we’ll delete it for you." };

  // Delete stored files (they don't cascade), then the auth user; the
  // database rows cascade from auth.users → profiles → everything else.
  for (const bucket of ["avatars", "project-media"]) {
    const { data: top } = await admin.storage.from(bucket).list(user.id, { limit: 1000 });
    const paths: string[] = [];
    for (const entry of top ?? []) {
      if (entry.id) paths.push(`${user.id}/${entry.name}`);
      else {
        const { data: inner } = await admin.storage.from(bucket).list(`${user.id}/${entry.name}`, { limit: 1000 });
        for (const f of inner ?? []) paths.push(`${user.id}/${entry.name}/${f.name}`);
      }
    }
    if (paths.length) await admin.storage.from(bucket).remove(paths);
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[settings] delete user failed", { code: error.code });
    return { message: "We couldn’t delete your account. Please contact us." };
  }
  const db = await createClient();
  await db.auth.signOut();
  if (profile.username) updateTag(`profile:${profile.username}`);
  updateTag("talent");
  updateTag("projects");
  redirect("/account-deleted");
}
