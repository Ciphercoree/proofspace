"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { EXTENSIONS, sniffType } from "@/lib/uploads";
import { formToObject, zodFields, type FormState } from "@/lib/validation/common";
import { profileSchema } from "@/lib/validation/profile";
import { UPLOAD_RULES } from "@/lib/validation/project";

function invalidate(...usernames: (string | null)[]) {
  for (const u of new Set(usernames)) if (u) updateTag(`profile:${u}`);
  updateTag("talent");
  updateTag("projects");
}

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  const raw = formToObject(fd);
  const parsed = profileSchema.safeParse({ ...raw, open_to_work: raw.open_to_work === "on" });
  if (!parsed.success) return { fields: zodFields(parsed.error), values: raw, message: "Please fix the highlighted fields." };

  const db = await createClient();
  const { error } = await db.from("profiles").update(parsed.data).eq("id", user.id);
  if (error) {
    if (error.code === "23505") return { fields: { username: "That username is taken." }, values: raw };
    console.error("[profile] update failed", { code: error.code });
    return { message: "We couldn’t save your profile. Please try again.", values: raw };
  }
  invalidate(profile.username, parsed.data.username);
  return { ok: true, message: "Profile saved." };
}

const avatarRequest = z.object({ size: z.number().int().positive(), type: z.string().max(100) });

export async function createAvatarTarget(input: z.input<typeof avatarRequest>) {
  const { user } = await requireMember();
  const req = avatarRequest.safeParse(input);
  if (!req.success) return { error: "Invalid upload." };
  const rules = UPLOAD_RULES.avatar;
  if (!(rules.types as readonly string[]).includes(req.data.type)) return { error: "Use a PNG, JPEG or WebP image." };
  if (req.data.size > rules.max) return { error: "Profile photos can be up to 2 MB." };
  if (!rateLimit(`avatar:${user.id}`, 10, 60 * 60_000).ok) return { error: "Too many uploads. Please try again later." };
  const db = await createClient();
  const path = `${user.id}/${randomUUID()}.${EXTENSIONS[req.data.type]}`;
  const { data, error } = await db.storage.from("avatars").createSignedUploadUrl(path);
  if (error || !data) return { error: "Uploads aren’t available right now." };
  return { path: data.path, token: data.token };
}

export async function setAvatar(path: string) {
  const { user, profile } = await requireMember();
  if (!new RegExp(`^${user.id}/[0-9a-f-]{36}\\.(png|jpg|webp)$`).test(path)) return { error: "Invalid upload path." };
  const db = await createClient();
  const { data: blob } = await db.storage.from("avatars").download(path);
  if (!blob) return { error: "We couldn’t find the uploaded image." };
  const real = sniffType(new Uint8Array(await blob.slice(0, 16).arrayBuffer()));
  if (!real || !(UPLOAD_RULES.avatar.types as readonly string[]).includes(real) || blob.size > UPLOAD_RULES.avatar.max) {
    await db.storage.from("avatars").remove([path]);
    return { error: "That file isn’t a supported image." };
  }
  const old = profile.avatar_path;
  await db.from("profiles").update({ avatar_path: path }).eq("id", user.id);
  if (old && old !== path) await db.storage.from("avatars").remove([old]);
  invalidate(profile.username);
  return { ok: true };
}

export async function removeAvatar() {
  const { user, profile } = await requireMember();
  if (!profile.avatar_path) return;
  const db = await createClient();
  await db.storage.from("avatars").remove([profile.avatar_path]);
  await db.from("profiles").update({ avatar_path: null }).eq("id", user.id);
  invalidate(profile.username);
}
