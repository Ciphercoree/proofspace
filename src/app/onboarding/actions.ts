"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { zodFields, type FormState } from "@/lib/validation/common";
import { onboardingSchema, username as usernameSchema } from "@/lib/validation/profile";

export async function checkUsername(raw: string): Promise<{ ok: boolean; message: string }> {
  const user = await requireUser();
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const db = await createClient();
  const { data } = await db.rpc("find_member", { handle: parsed.data });
  const taken = Array.isArray(data) && data.length > 0 && data[0].id !== user.id;
  return taken ? { ok: false, message: "That username is taken." } : { ok: true, message: "Available" };
}

export async function completeOnboarding(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/onboarding");
  const parsed = onboardingSchema.safeParse({
    account_type: fd.get("account_type") ?? "",
    username: fd.get("username") ?? "",
    display_name: fd.get("display_name") ?? "",
    headline: fd.get("headline") ?? "",
    skills: fd.getAll("skills").map(String),
  });
  if (!parsed.success) return { fields: zodFields(parsed.error), message: "Please check the highlighted steps." };

  const db = await createClient();
  const { error } = await db
    .from("profiles")
    .update({
      account_type: parsed.data.account_type,
      username: parsed.data.username,
      display_name: parsed.data.display_name,
      headline: parsed.data.headline ?? null,
      onboarded_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    if (error.code === "23505") return { fields: { username: "That username is taken." }, message: "Please choose another username." };
    console.error("[onboarding] profile update failed", { code: error.code });
    return { message: "We couldn’t save your profile. Please try again." };
  }

  if (parsed.data.skills.length) {
    const { error: skillError } = await db
      .from("user_skills")
      .upsert(parsed.data.skills.map((skill_id) => ({ user_id: user.id, skill_id })), { onConflict: "user_id,skill_id", ignoreDuplicates: true });
    if (skillError) console.error("[onboarding] skills insert failed", { code: skillError.code });
  }

  updateTag("talent");
  redirect("/dashboard?welcome=1");
}
