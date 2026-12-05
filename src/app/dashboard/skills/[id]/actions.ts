"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { runAssessment } from "@/lib/assessment/run";
import { requireMember } from "@/lib/auth/dal";
import { rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { httpsUrl, zodFields, type FormState } from "@/lib/validation/common";

const uuid = z.string().uuid();

const evidenceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("project"), user_skill_id: uuid, project_id: uuid }),
  z.object({
    kind: z.literal("link"),
    user_skill_id: uuid,
    title: z.string().trim().min(1, "Give the link a title.").max(120),
    url: httpsUrl("Link").refine((v) => Boolean(v), "Add an https:// link."),
  }),
  z.object({
    kind: z.literal("note"),
    user_skill_id: uuid,
    title: z.string().trim().min(1, "Give the note a title.").max(120),
    note: z.string().trim().min(20, "Write at least a couple of sentences.").max(2000),
  }),
]);

function invalidate(username: string | null) {
  if (username) updateTag(`profile:${username}`);
  refresh();
}

export async function addEvidence(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  const parsed = evidenceSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: "Please check the highlighted fields.", fields: zodFields(parsed.error) };
  const v = parsed.data;
  const db = await createClient();
  let title = "title" in v ? v.title : "";
  if (v.kind === "project") {
    const { data: project } = await db.from("projects").select("title").eq("id", v.project_id).maybeSingle();
    if (!project) return { message: "That project isn’t available." };
    title = project.title;
  }
  // RLS checks that the skill is yours and that you own or collaborated on the project.
  const { error } = await db.from("skill_evidence").insert({
    user_skill_id: v.user_skill_id,
    user_id: user.id,
    kind: v.kind,
    title,
    project_id: v.kind === "project" ? v.project_id : null,
    url: v.kind === "link" ? v.url : null,
    note: v.kind === "note" ? v.note : null,
  });
  if (error) return { message: error.code === "23505" ? "That project is already attached." : "We couldn’t add that evidence." };
  invalidate(profile.username);
  return { ok: true, message: "Evidence added." };
}

export async function removeEvidence(fd: FormData) {
  const { user, profile } = await requireMember();
  const id = uuid.parse(fd.get("id"));
  const db = await createClient();
  await db.from("skill_evidence").delete().eq("id", id).eq("user_id", user.id);
  invalidate(profile.username);
}

export async function requestAssessment(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  const id = uuid.safeParse(fd.get("user_skill_id"));
  if (!id.success) return { message: "Unknown skill." };
  if (!rateLimit(`assess:${user.id}`, 3, 10 * 60_000).ok) return { message: "Please wait a few minutes before requesting another assessment." };
  const result = await runAssessment(user.id, id.data);
  invalidate(profile.username);
  updateTag("talent");
  if (!result.ok) return { message: result.message };
  return {
    ok: true,
    message: result.promoted
      ? "Assessment complete. This skill is now labelled AI-assessed."
      : "Assessment complete. The label didn’t change: see the report for what would strengthen the evidence.",
  };
}
