"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { getStudio } from "@/lib/data/studio";
import { postMessage } from "@/lib/messages";
import { TEAM_STATUSES } from "@/lib/opportunities";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { EXTENSIONS, sniffType } from "@/lib/uploads";
import { formToObject, zodFields, type FormState } from "@/lib/validation/common";
import { opportunitySchema, orgSchema } from "@/lib/validation/studio";
import { kickEmails } from "@/lib/notify/kick";

/**
 * Employer Studio actions. Each one re-reads who the user is and which
 * organisation they belong to; the database (RLS and triggers) enforces the
 * same rules again, so nothing here relies on the browser for authorisation.
 */

const uuid = z.string().uuid();

async function requireOrg(owner = false) {
  const s = await getStudio();
  if (!s.member) redirect("/studio");
  if (owner && s.member.role !== "owner") throw new Error("Only owners can do that.");
  return { ...s, member: s.member };
}

function invalidateOrg(slug: string, opportunityId?: string) {
  updateTag("opportunities");
  updateTag(`org:${slug}`);
  if (opportunityId) updateTag(`opportunity:${opportunityId}`);
  refresh();
}

/* ── Organisation ─────────────────────────────────────────────────────── */

export async function createOrganization(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireMember("/studio");
  const values = formToObject(fd);
  const parsed = orgSchema.safeParse(values);
  if (!parsed.success) return { message: "Please check the highlighted fields.", fields: zodFields(parsed.error), values };
  if (!rateLimit(`org-create:${user.id}`, 5, 60 * 60_000).ok) return { message: "Too many attempts. Try again later.", values };
  const db = await createClient();
  const { error } = await db.from("organizations").insert(parsed.data);
  if (error) {
    if (error.code === "23505") return { message: "That address is taken.", fields: { slug: "Already in use." }, values };
    return { message: "We couldn’t create the organisation. If you already belong to one, you can’t create another.", values };
  }
  updateTag(`org:${parsed.data.slug}`);
  redirect("/studio");
}

export async function updateOrganization(_: FormState, fd: FormData): Promise<FormState> {
  const { member } = await requireOrg(true);
  const values = formToObject(fd);
  const parsed = orgSchema.safeParse({ ...values, slug: member.org.slug });
  if (!parsed.success) return { message: "Please check the highlighted fields.", fields: zodFields(parsed.error), values };
  const { slug: _slug, ...rest } = parsed.data;
  void _slug;
  const db = await createClient();
  const { error } = await db.from("organizations").update(rest).eq("id", member.org.id);
  if (error) return { message: "We couldn’t save your changes.", values };
  invalidateOrg(member.org.slug);
  return { ok: true, message: "Saved." };
}

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const LOGO_MAX = 1024 * 1024;

export async function createLogoTarget(input: { size: number; type: string }) {
  const { user, member } = await requireOrg(true);
  if (!LOGO_TYPES.includes(input.type)) return { error: "Use a PNG, JPEG or WebP image." };
  if (!(input.size > 0) || input.size > LOGO_MAX) return { error: "Logos can be up to 1 MB." };
  if (!rateLimit(`logo:${user.id}`, 10, 60 * 60_000).ok) return { error: "Too many uploads. Please try again later." };
  const db = await createClient();
  const { data, error } = await db.storage.from("org-logos").createSignedUploadUrl(`${member.org.id}/${randomUUID()}.${EXTENSIONS[input.type]}`);
  if (error || !data) return { error: "Uploads aren’t available right now." };
  return { path: data.path, token: data.token };
}

export async function setLogo(path: string) {
  const { member } = await requireOrg(true);
  if (!new RegExp(`^${member.org.id}/[0-9a-f-]{36}\\.(png|jpg|webp)$`).test(path)) return { error: "Invalid upload path." };
  const db = await createClient();
  const { data: blob } = await db.storage.from("org-logos").download(path);
  if (!blob) return { error: "We couldn’t find the uploaded image." };
  const real = sniffType(new Uint8Array(await blob.slice(0, 16).arrayBuffer()));
  if (!real || !LOGO_TYPES.includes(real) || blob.size > LOGO_MAX) {
    await db.storage.from("org-logos").remove([path]);
    return { error: "That file isn’t a supported image." };
  }
  const old = member.org.logo_path;
  await db.from("organizations").update({ logo_path: path }).eq("id", member.org.id);
  if (old && old !== path) await db.storage.from("org-logos").remove([old]);
  invalidateOrg(member.org.slug);
  return { ok: true };
}

export async function removeLogo() {
  const { member } = await requireOrg(true);
  if (!member.org.logo_path) return;
  const db = await createClient();
  await db.storage.from("org-logos").remove([member.org.logo_path]);
  await db.from("organizations").update({ logo_path: null }).eq("id", member.org.id);
  invalidateOrg(member.org.slug);
}

/* ── Team ─────────────────────────────────────────────────────────────── */

export async function inviteTeammate(_: FormState, fd: FormData): Promise<FormState> {
  const { user, member } = await requireOrg(true);
  const handle = String(fd.get("username") ?? "").trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_]{3,30}$/.test(handle)) return { message: "Enter a PROOFSPACE username.", fields: { username: "Enter a username." } };
  if (!rateLimit(`team-invite:${user.id}`, 30, 60 * 60_000).ok) return { message: "Too many invitations. Try again later." };
  const db = await createClient();
  const { data: found } = await db.rpc("find_member", { handle });
  const person = (found as { id: string; username: string }[] | null)?.[0];
  if (!person) return { message: "No member has that username.", fields: { username: "Not found." } };
  if (person.id === user.id) return { message: "You’re already on the team." };
  const { error } = await db.from("org_invites").insert({ org_id: member.org.id, user_id: person.id, invited_by: user.id });
  if (error) return { message: error.code === "23505" ? "They’ve already been invited." : "We couldn’t send that invitation." };
  kickEmails();
  refresh();
  return { ok: true, message: `Invited @${person.username}. They’ll see the invitation when they open Employer Studio.` };
}

export async function cancelTeamInvite(fd: FormData) {
  const { member } = await requireOrg(true);
  const id = uuid.parse(fd.get("user_id"));
  const db = await createClient();
  await db.from("org_invites").delete().eq("org_id", member.org.id).eq("user_id", id);
  refresh();
}

export async function removeTeammate(fd: FormData) {
  const { member } = await requireOrg(true);
  const id = uuid.parse(fd.get("user_id"));
  const db = await createClient();
  await db.from("org_members").delete().eq("org_id", member.org.id).eq("user_id", id).eq("role", "recruiter");
  refresh();
}

export async function leaveOrganization() {
  const { user, member } = await requireOrg();
  if (member.role === "owner") return;
  const db = await createClient();
  await db.from("org_members").delete().eq("user_id", user.id);
  redirect("/studio");
}

export async function acceptTeamInvite(fd: FormData) {
  await requireMember("/studio");
  const org = uuid.parse(fd.get("org_id"));
  const db = await createClient();
  await db.rpc("accept_org_invite", { o: org });
  redirect("/studio");
}

export async function declineTeamInvite(fd: FormData) {
  const { user } = await requireMember("/studio");
  const org = uuid.parse(fd.get("org_id"));
  const db = await createClient();
  await db.from("org_invites").delete().eq("org_id", org).eq("user_id", user.id);
  refresh();
}

/* ── Opportunities ────────────────────────────────────────────────────── */

const ids = (fd: FormData, key: string) => [...new Set(fd.getAll(key).map(String).filter((v) => uuid.safeParse(v).success))];

export async function saveOpportunity(_: FormState, fd: FormData): Promise<FormState> {
  const { user, member } = await requireOrg();
  const values = formToObject(fd);
  const parsed = opportunitySchema.safeParse(values);
  if (!parsed.success) return { message: "Please check the highlighted fields.", fields: zodFields(parsed.error), values };
  const required = ids(fd, "required").slice(0, 12);
  const nice = ids(fd, "nice").filter((id) => !required.includes(id)).slice(0, 12);
  const existing = values.id ? uuid.safeParse(values.id) : null;
  const db = await createClient();

  let id: string;
  if (existing?.success) {
    const { data, error } = await db.from("opportunities").update(parsed.data).eq("id", existing.data).eq("org_id", member.org.id).select("id").maybeSingle();
    if (error || !data) return { message: "We couldn’t save this opportunity.", values };
    id = data.id;
    await db.from("opportunity_skills").delete().eq("opportunity_id", id);
  } else {
    const { data, error } = await db
      .from("opportunities")
      .insert({ ...parsed.data, org_id: member.org.id, created_by: user.id, status: "draft" })
      .select("id")
      .single();
    if (error || !data) return { message: "We couldn’t create this opportunity.", values };
    id = data.id;
  }
  const rows = [
    ...required.map((skill_id) => ({ opportunity_id: id, skill_id, importance: "required" })),
    ...nice.map((skill_id) => ({ opportunity_id: id, skill_id, importance: "nice" })),
  ];
  if (rows.length) await db.from("opportunity_skills").insert(rows);
  invalidateOrg(member.org.slug, id);
  if (!existing?.success) redirect(`/studio/opportunities/${id}`);
  return { ok: true, message: "Saved." };
}

export async function setOpportunityStatus(_: FormState, fd: FormData): Promise<FormState> {
  const { member } = await requireOrg();
  const id = uuid.parse(fd.get("id"));
  const status = z.enum(["draft", "open", "closed"]).parse(fd.get("status"));
  const db = await createClient();
  const { error } = await db.from("opportunities").update({ status }).eq("id", id).eq("org_id", member.org.id);
  if (error) {
    if (error.hint === "plan_limit") return { message: "Early-access organisations can have 3 open opportunities at once. Close one to open another." };
    return { message: "We couldn’t change the status." };
  }
  invalidateOrg(member.org.slug, id);
  return { ok: true, message: status === "open" ? "Published. It’s now listed on the marketplace." : status === "closed" ? "Closed to new applications." : "Moved back to draft." };
}

export async function deleteDraft(fd: FormData) {
  const { member } = await requireOrg();
  const id = uuid.parse(fd.get("id"));
  const db = await createClient();
  await db.from("opportunities").delete().eq("id", id).eq("org_id", member.org.id).eq("status", "draft");
  invalidateOrg(member.org.slug, id);
  redirect("/studio/opportunities");
}

/* ── Pipeline ─────────────────────────────────────────────────────────── */

export async function setApplicationStatus(fd: FormData) {
  await requireOrg();
  const id = uuid.parse(fd.get("id"));
  const status = z.enum(TEAM_STATUSES as [string, ...string[]]).parse(fd.get("status"));
  const db = await createClient();
  // RLS limits this to your organisation's applications; the trigger blocks anything but a status change.
  await db.from("applications").update({ status }).eq("id", id);
  kickEmails();
  refresh();
}

export async function addTeamNote(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireOrg();
  const parsed = z
    .object({ application_id: uuid, body: z.string().trim().min(1, "Write a note first.").max(2000) })
    .safeParse({ application_id: fd.get("application_id"), body: fd.get("body") });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message, fields: { body: parsed.error.issues[0]?.message ?? "" } };
  const db = await createClient();
  const { error } = await db.from("application_notes").insert({ ...parsed.data, author_id: user.id });
  if (error) return { message: "We couldn’t save that note." };
  refresh();
  return { ok: true, message: "Note added." };
}

export async function sendTeamMessage(_: FormState, fd: FormData): Promise<FormState> {
  await requireOrg();
  return postMessage(fd);
}

/* ── Talent ───────────────────────────────────────────────────────────── */

export async function toggleSavedCandidate(fd: FormData) {
  const { user, member } = await requireOrg();
  const id = uuid.parse(fd.get("user_id"));
  const db = await createClient();
  if (fd.get("saved") === "1") {
    await db.from("saved_candidates").delete().eq("org_id", member.org.id).eq("user_id", id);
  } else {
    await db.from("saved_candidates").insert({ org_id: member.org.id, user_id: id, saved_by: user.id });
  }
  refresh();
}

export async function inviteCandidate(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireOrg();
  const parsed = z
    .object({
      user_id: uuid,
      opportunity_id: z.string().uuid("Pick an open opportunity."),
      message: z.string().trim().max(1000, "Keep it to 1,000 characters.").transform((v) => v || null),
    })
    .safeParse({ user_id: fd.get("user_id"), opportunity_id: fd.get("opportunity_id"), message: fd.get("message") ?? "" });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Check the form.", fields: zodFields(parsed.error) };
  if (!rateLimit(`talent-invite:${user.id}`, 50, 24 * 60 * 60_000).ok) return { message: "You’ve sent a lot of invitations today. Try again tomorrow." };
  const db = await createClient();
  const { error } = await db.from("opportunity_invites").insert({ ...parsed.data, invited_by: user.id });
  if (error) return { message: error.code === "23505" ? "They’ve already been invited to that opportunity." : "We couldn’t send that invitation." };
  kickEmails();
  refresh();
  return { ok: true, message: "Invitation sent. They’ll see it in their Applications dashboard." };
}
