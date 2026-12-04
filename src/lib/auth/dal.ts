import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Profile } from "@/lib/db/types";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Data access layer for the signed-in user. Every server page and action
 * that needs the user goes through here; RLS enforces the same rules again
 * in the database.
 */

export type SessionUser = { id: string; email: string; emailConfirmed: boolean };

/** The verified current user, or null. getUser() asks the Auth server, so it cannot be spoofed with a forged cookie. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  if (!supabaseConfigured) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "", emailConfirmed: Boolean(data.user.email_confirmed_at) };
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return (data as Profile) ?? null;
});

export async function requireUser(next = "/dashboard"): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** Signed in AND finished onboarding; otherwise sends them where they need to go. */
export async function requireMember(next = "/dashboard"): Promise<{ user: SessionUser; profile: Profile }> {
  const user = await requireUser(next);
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarded_at) redirect("/onboarding");
  return { user, profile };
}
