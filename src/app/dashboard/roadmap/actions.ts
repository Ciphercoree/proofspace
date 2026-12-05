"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { getCareerRoles, getMyHeldSkills } from "@/lib/data/intelligence";
import { planRoadmap } from "@/lib/growth/plan";
import { createClient } from "@/lib/supabase/server";
import { optionalText, zodFields, type FormState } from "@/lib/validation/common";

const uuid = z.string().uuid();

export async function startRoadmap(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireMember("/dashboard/roadmap");
  const parsed = z
    .object({ role_id: z.coerce.number().int().positive({ message: "Choose a target role." }), goal: optionalText(280, "Goal") })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: "Please check the highlighted fields.", fields: zodFields(parsed.error) };
  const role = (await getCareerRoles()).find((r) => r.id === parsed.data.role_id);
  if (!role) return { fields: { role_id: "Choose a target role." } };

  const db = await createClient();
  await db.from("roadmaps").update({ status: "archived" }).eq("user_id", user.id).eq("status", "active");
  const { data: roadmap, error } = await db
    .from("roadmaps")
    .insert({ user_id: user.id, role_id: role.id, goal: parsed.data.goal })
    .select("id")
    .single();
  if (error || !roadmap) return { message: "We couldn’t create your roadmap." };

  const plan = planRoadmap(role.skills, await getMyHeldSkills(db, user.id));
  const { error: mError } = await db.from("roadmap_milestones").insert(
    plan.map((m) => ({
      roadmap_id: roadmap.id,
      user_id: user.id,
      skill_id: m.skill_id,
      kind: m.kind,
      source: "gap",
      title: m.title,
      detail: m.detail,
      position: m.position,
    })),
  );
  if (mError) return { message: "We created the roadmap but couldn’t add its steps." };
  refresh();
  return { ok: true, message: `Roadmap to ${role.title} created.` };
}

export async function setMilestoneStatus(fd: FormData) {
  const { user } = await requireMember("/dashboard/roadmap");
  const id = uuid.parse(fd.get("id"));
  const status = z.enum(["todo", "doing", "done"]).parse(fd.get("status"));
  const db = await createClient();
  await db.from("roadmap_milestones").update({ status }).eq("id", id).eq("user_id", user.id);
  refresh();
}

export async function addCustomMilestone(_: FormState, fd: FormData): Promise<FormState> {
  const { user } = await requireMember("/dashboard/roadmap");
  const parsed = z
    .object({ roadmap_id: uuid, title: z.string().trim().min(1, "Name the step.").max(160), detail: optionalText(1000, "Details") })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { message: "Please check the highlighted fields.", fields: zodFields(parsed.error) };
  const db = await createClient();
  const { error } = await db.from("roadmap_milestones").insert({
    roadmap_id: parsed.data.roadmap_id,
    user_id: user.id,
    kind: "custom",
    source: "custom",
    title: parsed.data.title,
    detail: parsed.data.detail,
    position: 10_000,
  });
  if (error) return { message: "We couldn’t add that step." };
  refresh();
  return { ok: true, message: "Step added." };
}

/** Adds one of an assessment's suggested challenges to the active roadmap. */
export async function addChallenge(fd: FormData) {
  const { user } = await requireMember("/dashboard/roadmap");
  const assessmentId = uuid.parse(fd.get("assessment_id"));
  const index = z.coerce.number().int().min(0).max(5).parse(fd.get("index"));
  const db = await createClient();
  const [{ data: a }, { data: roadmap }] = await Promise.all([
    db.from("assessments").select("id, skill_id, result").eq("id", assessmentId).eq("user_id", user.id).eq("status", "completed").maybeSingle(),
    db.from("roadmaps").select("id").eq("user_id", user.id).eq("status", "active").maybeSingle(),
  ]);
  const challenge = (a?.result as { challenges?: { title: string; brief: string; difficulty: string }[] } | null)?.challenges?.[index];
  if (!a || !roadmap || !challenge) return;
  const { data: existing } = await db.from("roadmap_milestones").select("id").eq("roadmap_id", roadmap.id).eq("assessment_id", a.id).eq("title", challenge.title.slice(0, 160)).maybeSingle();
  if (!existing) {
    await db.from("roadmap_milestones").insert({
      roadmap_id: roadmap.id,
      user_id: user.id,
      skill_id: a.skill_id,
      kind: "challenge",
      source: "assessment",
      assessment_id: a.id,
      title: challenge.title.slice(0, 160),
      detail: `${challenge.brief} (${challenge.difficulty})`.slice(0, 1000),
      position: 5_000,
    });
  }
  refresh();
}

export async function deleteMilestone(fd: FormData) {
  const { user } = await requireMember("/dashboard/roadmap");
  const id = uuid.parse(fd.get("id"));
  const db = await createClient();
  // Gap steps come from the role and stay; your own and suggested ones can go.
  await db.from("roadmap_milestones").delete().eq("id", id).eq("user_id", user.id).neq("source", "gap");
  refresh();
}

export async function archiveRoadmap(fd: FormData) {
  const { user } = await requireMember("/dashboard/roadmap");
  const id = uuid.parse(fd.get("id"));
  const db = await createClient();
  await db.from("roadmaps").update({ status: "archived" }).eq("id", id).eq("user_id", user.id);
  refresh();
}
