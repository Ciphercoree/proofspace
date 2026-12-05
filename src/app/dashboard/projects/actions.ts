"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { slugify } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";
import { EXTENSIONS, cleanFileName, sniffType } from "@/lib/uploads";
import { formToObject, zodFields, type FormState } from "@/lib/validation/common";
import { UPLOAD_RULES, projectSchema } from "@/lib/validation/project";
import { kickEmails } from "@/lib/notify/kick";

const uuid = z.string().uuid();
const BUCKET = "project-media";

/** Refreshes every cached public view a project change could affect. */
function invalidate(username: string | null) {
  if (username) updateTag(`profile:${username}`);
  updateTag("projects");
  updateTag("talent");
}

function parseProject(fd: FormData) {
  return projectSchema.safeParse({ ...formToObject(fd), skills: fd.getAll("skills").map(String) });
}

/** Finds a slug unique among this owner's projects: "my-app", "my-app-2", … */
async function uniqueSlug(db: Awaited<ReturnType<typeof createClient>>, ownerId: string, title: string, exceptId?: string) {
  const base = slugify(title) || "project";
  const { data } = await db.from("projects").select("id, slug").eq("owner_id", ownerId).like("slug", `${base}%`);
  const taken = new Set((data ?? []).filter((r) => r.id !== exceptId).map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 500; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${randomUUID().slice(0, 6)}`;
}

/** Links skills to a project and makes sure they're on the owner's skill list. */
async function syncSkills(db: Awaited<ReturnType<typeof createClient>>, userId: string, projectId: string, skills: string[]) {
  await db.from("project_skills").delete().eq("project_id", projectId);
  if (!skills.length) return;
  await db.from("project_skills").insert(skills.map((skill_id) => ({ project_id: projectId, skill_id })));
  await db
    .from("user_skills")
    .upsert(skills.map((skill_id) => ({ user_id: userId, skill_id })), { onConflict: "user_id,skill_id", ignoreDuplicates: true });
}

export async function createProject(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  const parsed = parseProject(fd);
  if (!parsed.success) return { fields: zodFields(parsed.error), values: formToObject(fd), message: "Please fix the highlighted fields." };
  if (!rateLimit(`project-create:${user.id}`, 20, 60 * 60_000).ok) return { message: "You’ve created a lot of projects in the last hour. Please try again later." };

  const db = await createClient();
  const { skills, ...fields } = parsed.data;
  const { data, error } = await db
    .from("projects")
    .insert({ ...fields, owner_id: user.id, slug: await uniqueSlug(db, user.id, fields.title) })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[projects] create failed", { code: error?.code });
    return { message: "We couldn’t create the project. Please try again.", values: formToObject(fd) };
  }
  await syncSkills(db, user.id, data.id, skills);
  invalidate(profile.username);
  redirect(`/dashboard/projects/${data.id}?created=1`);
}

export async function updateProject(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { message: "Unknown project." };
  const parsed = parseProject(fd);
  if (!parsed.success) return { fields: zodFields(parsed.error), values: formToObject(fd), message: "Please fix the highlighted fields." };

  const db = await createClient();
  const { data: existing } = await db.from("projects").select("id, title").eq("id", id.data).eq("owner_id", user.id).maybeSingle();
  if (!existing) return { message: "Project not found." };

  const { skills, ...fields } = parsed.data;
  const slug = fields.title !== existing.title ? await uniqueSlug(db, user.id, fields.title, id.data) : undefined;
  const { error } = await db
    .from("projects")
    .update({ ...fields, ...(slug ? { slug } : {}) })
    .eq("id", id.data)
    .eq("owner_id", user.id);
  if (error) {
    console.error("[projects] update failed", { code: error.code });
    return { message: "We couldn’t save your changes. Please try again." };
  }
  await syncSkills(db, user.id, id.data, skills);
  invalidate(profile.username);
  return { ok: true, message: "Saved." };
}

export async function setProjectStatus(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.parse(fd.get("id"));
  const status = fd.get("status") === "published" ? "published" : "draft";
  const db = await createClient();
  await db.from("projects").update({ status }).eq("id", id).eq("owner_id", user.id);
  invalidate(profile.username);
}

export async function deleteProject(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.parse(fd.get("id"));
  if (fd.get("confirm") !== "delete") redirect(`/dashboard/projects/${id}?error=confirm`);
  const db = await createClient();
  // Remove stored files first; the rows cascade when the project is deleted.
  const { data: files } = await db.storage.from(BUCKET).list(`${user.id}/${id}`, { limit: 1000 });
  if (files?.length) await db.storage.from(BUCKET).remove(files.map((f) => `${user.id}/${id}/${f.name}`));
  await db.from("projects").delete().eq("id", id).eq("owner_id", user.id);
  invalidate(profile.username);
  redirect("/dashboard/projects?deleted=1");
}

// ── Uploads ────────────────────────────────────────────────────────────
// The browser uploads straight to storage with a one-time signed URL (large
// files never pass through our server), then we verify the stored object.

const uploadRequest = z.object({
  projectId: uuid,
  kind: z.enum(["image", "document"]),
  fileName: z.string().min(1).max(300),
  size: z.number().int().positive(),
  type: z.string().max(100),
});

export async function createUploadTarget(input: z.input<typeof uploadRequest>) {
  const { user } = await requireMember();
  const req = uploadRequest.safeParse(input);
  if (!req.success) return { error: "Invalid upload request." };
  const rules = UPLOAD_RULES[req.data.kind];
  if (!(rules.types as readonly string[]).includes(req.data.type)) {
    return { error: req.data.kind === "image" ? "Images must be PNG, JPEG, WebP or GIF." : "Documents must be PDF files." };
  }
  if (req.data.size > rules.max) return { error: `That file is too large (max ${rules.max / 1024 / 1024} MB).` };
  if (!rateLimit(`upload:${user.id}`, 60, 60 * 60_000).ok) return { error: "Upload limit reached. Please try again later." };

  const db = await createClient();
  const { data: project } = await db.from("projects").select("id").eq("id", req.data.projectId).eq("owner_id", user.id).maybeSingle();
  if (!project) return { error: "Project not found." };
  const { count } = await db.from("project_assets").select("id", { count: "exact", head: true }).eq("project_id", project.id);
  if ((count ?? 0) >= 20) return { error: "A project can have up to 20 files." };

  const path = `${user.id}/${project.id}/${randomUUID()}.${EXTENSIONS[req.data.type]}`;
  const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "Uploads aren’t available right now." };
  return { path: data.path, token: data.token };
}

const registerRequest = z.object({
  projectId: uuid,
  path: z.string().max(300),
  fileName: z.string().min(1).max(300),
  kind: z.enum(["image", "document"]),
  asCover: z.boolean().default(false),
});

export async function registerUpload(input: z.input<typeof registerRequest>) {
  const { user, profile } = await requireMember();
  const req = registerRequest.safeParse(input);
  if (!req.success) return { error: "Invalid upload." };
  const { projectId, path, kind } = req.data;
  // The path must sit in this user's folder for this project, with no traversal.
  const expected = new RegExp(`^${user.id}/${projectId}/[0-9a-f-]{36}\\.(png|jpg|gif|webp|pdf)$`);
  if (!expected.test(path)) return { error: "Invalid upload path." };

  const db = await createClient();
  const { data: project } = await db.from("projects").select("id, cover_path").eq("id", projectId).eq("owner_id", user.id).maybeSingle();
  if (!project) return { error: "Project not found." };

  // Verify the stored bytes, not the browser's claims.
  const { data: blob, error: dlError } = await db.storage.from(BUCKET).download(path);
  const reject = async (msg: string) => {
    await db.storage.from(BUCKET).remove([path]);
    return { error: msg };
  };
  if (dlError || !blob) return { error: "We couldn’t find the uploaded file." };
  const rules = UPLOAD_RULES[kind];
  if (blob.size > rules.max) return reject("That file is too large.");
  const real = sniffType(new Uint8Array(await blob.slice(0, 16).arrayBuffer()));
  if (!real || !(rules.types as readonly string[]).includes(real) || EXTENSIONS[real] !== path.split(".").pop()) {
    return reject("That file’s contents don’t match an allowed type.");
  }

  const { error } = await db.from("project_assets").insert({
    project_id: projectId,
    kind,
    storage_path: path,
    file_name: cleanFileName(req.data.fileName),
    mime_type: real,
    size_bytes: blob.size,
  });
  if (error) return reject("We couldn’t save that file.");
  if (kind === "image" && (req.data.asCover || !project.cover_path)) {
    await db.from("projects").update({ cover_path: path }).eq("id", projectId).eq("owner_id", user.id);
  }
  invalidate(profile.username);
  return { ok: true };
}

export async function deleteAsset(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.parse(fd.get("asset_id"));
  const db = await createClient();
  // RLS only returns assets of projects this user owns.
  const { data: asset } = await db.from("project_assets").select("id, project_id, storage_path").eq("id", id).maybeSingle();
  if (!asset) return;
  await db.storage.from(BUCKET).remove([asset.storage_path]);
  await db.from("project_assets").delete().eq("id", id);
  const { data: project } = await db.from("projects").select("cover_path").eq("id", asset.project_id).eq("owner_id", user.id).maybeSingle();
  if (project?.cover_path === asset.storage_path) {
    const { data: next } = await db
      .from("project_assets")
      .select("storage_path")
      .eq("project_id", asset.project_id)
      .eq("kind", "image")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    await db.from("projects").update({ cover_path: next?.storage_path ?? null }).eq("id", asset.project_id).eq("owner_id", user.id);
  }
  invalidate(profile.username);
}

export async function setCover(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.parse(fd.get("asset_id"));
  const db = await createClient();
  const { data: asset } = await db.from("project_assets").select("project_id, storage_path, kind").eq("id", id).maybeSingle();
  if (!asset || asset.kind !== "image") return;
  await db.from("projects").update({ cover_path: asset.storage_path }).eq("id", asset.project_id).eq("owner_id", user.id);
  invalidate(profile.username);
}

// ── Collaborators ──────────────────────────────────────────────────────

export async function inviteCollaborator(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  const projectId = uuid.safeParse(fd.get("project_id"));
  const handle = z.string().trim().toLowerCase().min(3).max(30).safeParse(fd.get("username"));
  const role = z.string().trim().max(80).safeParse(fd.get("role") ?? "");
  if (!projectId.success || !handle.success) return { fields: { username: "Enter a PROOFSPACE username." } };
  if (!rateLimit(`invite:${user.id}`, 30, 60 * 60_000).ok) return { message: "Too many invitations. Please try again later." };

  const db = await createClient();
  const { data: found } = await db.rpc("find_member", { handle: handle.data.replace(/^@/, "") });
  const member = Array.isArray(found) ? found[0] : null;
  if (!member) return { fields: { username: "No member with that username." } };
  if (member.id === user.id) return { fields: { username: "You already own this project." } };

  const { error } = await db
    .from("project_collaborators")
    .insert({ project_id: projectId.data, user_id: member.id, role: role.success && role.data ? role.data : null });
  if (error) {
    if (error.code === "23505") return { fields: { username: "That member is already invited." } };
    return { message: "We couldn’t send that invitation." };
  }
  kickEmails();
  invalidate(profile.username);
  return { ok: true, message: `Invited @${member.username}. They’ll see it on their dashboard.` };
}

export async function removeCollaborator(fd: FormData) {
  const { profile } = await requireMember();
  const projectId = uuid.parse(fd.get("project_id"));
  const userId = uuid.parse(fd.get("user_id"));
  const db = await createClient();
  // RLS: only the project owner can delete other people's collaborator rows.
  await db.from("project_collaborators").delete().eq("project_id", projectId).eq("user_id", userId);
  invalidate(profile.username);
}
