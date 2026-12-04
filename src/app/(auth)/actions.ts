"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { appOrigin } from "@/lib/auth/origin";
import { breachCount } from "@/lib/auth/pwned";
import { rateLimit } from "@/lib/rate-limit";
import { safeNext } from "@/lib/slug";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { formToObject, zodFields, type FormState } from "@/lib/validation/common";
import { emailOnlySchema, newPasswordSchema, signInSchema, signUpSchema } from "@/lib/validation/auth";

const NOT_CONFIGURED: FormState = {
  message: "Accounts aren’t connected on this deployment yet. Please check back soon.",
};

async function limited(key: string, limit: number, windowMs: number): Promise<FormState | null> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
  const r = rateLimit(`${key}:${ip}`, limit, windowMs);
  return r.ok ? null : { message: `Too many attempts. Please wait ${Math.ceil(r.retryAfter / 60)} minute(s) and try again.` };
}

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_CONFIGURED;
  const values = formToObject(fd);
  delete values.password;
  const parsed = signUpSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { fields: zodFields(parsed.error), values };

  const blocked = await limited("signup", 5, 60 * 60_000);
  if (blocked) return { ...blocked, values };

  const seen = await breachCount(parsed.data.password);
  if (seen && seen > 0) {
    return {
      fields: { password: `This password has appeared in ${seen.toLocaleString("en")} data breaches. Please choose another.` },
      values,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await appOrigin()}/auth/confirm?next=/onboarding`,
      data: { display_name: parsed.data.display_name },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { fields: { password: error.message }, values };
    if (error.status === 429) return { message: "Too many sign-up attempts. Please try again later.", values };
    console.error("[auth] signUp failed", { code: error.code, status: error.status });
    return { message: "We couldn’t create your account. Please try again.", values };
  }
  // Same response whether or not the address already has an account,
  // so the form can't be used to discover who is registered.
  redirect(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_CONFIGURED;
  const values = formToObject(fd);
  delete values.password;
  const parsed = signInSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { fields: zodFields(parsed.error), values };

  const blocked = await limited("signin", 10, 15 * 60_000);
  if (blocked) return { ...blocked, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { message: "Please confirm your email first. Check your inbox for the link we sent.", values, ok: false };
    }
    return { message: "That email and password don’t match an account.", values };
  }
  redirect(safeNext(parsed.data.next));
}

export async function requestPasswordReset(_: FormState, fd: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_CONFIGURED;
  const parsed = emailOnlySchema.safeParse(formToObject(fd));
  if (!parsed.success) return { fields: zodFields(parsed.error), values: formToObject(fd) };
  const blocked = await limited("reset", 5, 60 * 60_000);
  if (blocked) return blocked;

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await appOrigin()}/auth/confirm?next=/reset-password`,
  });
  return { ok: true, message: "If an account uses that address, a reset link is on its way. It expires in one hour." };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_CONFIGURED;
  const parsed = newPasswordSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { fields: zodFields(parsed.error) };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { message: "Your reset link has expired. Please request a new one." };

  const seen = await breachCount(parsed.data.password);
  if (seen && seen > 0) {
    return { fields: { password: `This password has appeared in ${seen.toLocaleString("en")} data breaches. Please choose another.` } };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { fields: { password: "Choose a password you haven’t used here before." } };
    return { message: "We couldn’t update your password. Please try again." };
  }
  redirect("/dashboard?password=updated");
}

export async function resendVerification(_: FormState, fd: FormData): Promise<FormState> {
  if (!supabaseConfigured) return NOT_CONFIGURED;
  const parsed = emailOnlySchema.safeParse(formToObject(fd));
  if (!parsed.success) return { message: "That email address isn’t valid." };
  const blocked = await limited("resend", 3, 30 * 60_000);
  if (blocked) return blocked;
  const supabase = await createClient();
  await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: `${await appOrigin()}/auth/confirm?next=/onboarding` },
  });
  return { ok: true, message: "If that address is waiting for confirmation, we’ve sent a new link." };
}

export async function signOut() {
  if (supabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
