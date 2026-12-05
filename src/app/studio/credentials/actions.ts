"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getStudio } from "@/lib/data/studio";
import { kickEmails } from "@/lib/notify/kick";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { formToObject, zodFields, type FormState } from "@/lib/validation/common";
import { credentialSchema } from "@/lib/validation/credential";

const uuid = z.string().uuid();

async function requireOrg() {
  const s = await getStudio("/studio/credentials");
  if (!s.member) redirect("/studio");
  return { user: s.user, org: s.member.org };
}

/** Offers a credential. The person has to accept it before it appears anywhere. */
export async function offerCredential(_: FormState, fd: FormData): Promise<FormState> {
  const { user, org } = await requireOrg();
  const values = formToObject(fd);
  const parsed = credentialSchema.safeParse(values);
  if (!parsed.success) return { fields: zodFields(parsed.error), values };
  if (!rateLimit(`credential:${org.id}`, 50, 60 * 60_000).ok) return { message: "Too many credentials in a short time. Please try again later.", values };
  const c = parsed.data;

  const db = await createClient();
  const { data: found } = await db.rpc("find_member", { handle: c.username });
  const member = Array.isArray(found) ? found[0] : null;
  if (!member) return { fields: { username: "No member with that username." }, values };
  if (member.id === user.id) return { fields: { username: "You can’t issue a credential to yourself." }, values };

  const { error } = await db.from("verifications").insert({
    user_id: member.id,
    method: "org_credential",
    title: c.title,
    summary: c.summary ?? null,
    skill_id: c.skill_id,
    evidence_ref: c.evidence_ref ?? null,
    expires_at: c.expires_on ? `${c.expires_on}T23:59:59Z` : null,
    issuer_org_id: org.id,
    issuer_user_id: user.id,
  });
  if (error) return { message: error.message.includes("expiry") ? "The expiry date must be in the future." : "We couldn’t offer that credential.", values };
  kickEmails();
  refresh();
  return { ok: true, message: `Offered to @${member.username}. It appears on their profile once they accept.` };
}

/** Revokes an accepted credential, recording why. The public record disappears; the subject keeps the history. */
export async function revokeCredential(fd: FormData) {
  await requireOrg();
  const id = uuid.safeParse(fd.get("id"));
  const reason = z.string().trim().min(3).max(500).safeParse(fd.get("reason"));
  if (!id.success) return;
  const db = await createClient();
  const { data } = await db
    .from("verifications")
    .update({ status: "revoked", revocation_reason: reason.success ? reason.data : "Revoked by the issuer." })
    .eq("id", id.data)
    .eq("status", "verified")
    .select("user_id")
    .maybeSingle();
  if (data) {
    // The subject's evidence level may drop, so their cached profile is refreshed too.
    const handle = z.string().regex(/^[a-z0-9_-]{3,30}$/).safeParse(fd.get("username"));
    if (handle.success) updateTag(`profile:${handle.data}`);
    updateTag("verifications");
    kickEmails();
  }
  refresh();
}

/** Withdraws an offer that hasn't been answered yet. */
export async function withdrawOffer(fd: FormData) {
  await requireOrg();
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return;
  const db = await createClient();
  await db.from("verifications").delete().eq("id", id.data).eq("status", "pending").eq("method", "org_credential");
  refresh();
}
