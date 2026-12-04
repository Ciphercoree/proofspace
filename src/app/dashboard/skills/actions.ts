"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { slugify } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation/common";

const uuid = z.string().uuid();
const proficiency = z.enum(["beginner", "intermediate", "advanced", "expert"]);

function invalidate(username: string | null) {
  if (username) updateTag(`profile:${username}`);
  updateTag("talent");
}

export async function addSkills(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  const ids = z.array(uuid).max(30).safeParse(fd.getAll("skills").map(String));
  const custom = z.string().trim().max(60).safeParse(fd.get("custom") ?? "");
  if (!ids.success || !custom.success) return { message: "Please check your selection." };
  const db = await createClient();
  const toAdd = [...ids.data];

  if (custom.data) {
    if (!rateLimit(`custom-skill:${user.id}`, 10, 24 * 60 * 60_000).ok) return { message: "You’ve added many custom skills today. Please try again tomorrow." };
    const slug = slugify(custom.data, 60);
    if (!slug) return { fields: { custom: "Use letters or numbers in the skill name." } };
    const { data: existing } = await db.from("skills").select("id").eq("slug", slug).maybeSingle();
    if (existing) toAdd.push(existing.id);
    else {
      const { data: created, error } = await db.from("skills").insert({ slug, name: custom.data, created_by: user.id }).select("id").single();
      if (error || !created) return { fields: { custom: "We couldn’t add that skill." } };
      toAdd.push(created.id);
    }
  }
  if (!toAdd.length) return { message: "Choose at least one skill." };

  const { error } = await db
    .from("user_skills")
    .upsert(toAdd.map((skill_id) => ({ user_id: user.id, skill_id })), { onConflict: "user_id,skill_id", ignoreDuplicates: true });
  if (error) return { message: "We couldn’t add those skills." };
  invalidate(profile.username);
  return { ok: true, message: `Added ${toAdd.length} skill${toAdd.length === 1 ? "" : "s"}.` };
}

export async function updateSkill(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.parse(fd.get("id"));
  const patch: { proficiency?: string; is_public?: boolean } = {};
  const p = proficiency.safeParse(fd.get("proficiency"));
  if (p.success) patch.proficiency = p.data;
  if (fd.has("is_public")) patch.is_public = fd.get("is_public") === "true";
  if (!Object.keys(patch).length) return;
  const db = await createClient();
  // evidence_level is deliberately not updatable here (and a DB trigger forbids it).
  await db.from("user_skills").update(patch).eq("id", id).eq("user_id", user.id);
  invalidate(profile.username);
}

export async function removeSkill(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.parse(fd.get("id"));
  const db = await createClient();
  await db.from("user_skills").delete().eq("id", id).eq("user_id", user.id);
  invalidate(profile.username);
}
