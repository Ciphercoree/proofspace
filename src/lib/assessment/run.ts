import "server-only";
import { getAssessmentProvider } from "@/lib/ai";
import { AiUnavailableError, type AssessmentOutput, type EvidenceItem } from "@/lib/ai/types";
import { collectEvidence, getActiveRubric, STALE_PENDING_MS, type EvidenceView } from "@/lib/data/intelligence";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { earnsAiLevel, normaliseScores, overallLevel } from "./rubric";
import { asMemberPlan, assessmentBlock, startOfMonthUtc } from "@/lib/plans";

const MAX_EVIDENCE = 8;

export type RunResult = { ok: true; assessmentId: string; promoted: boolean } | { ok: false; message: string };

const fmtMonth = (d: string | null) => (d ? d.slice(0, 7) : null);

function toEvidenceItem(e: EvidenceView, i: number): EvidenceItem {
  const p = e.project;
  return {
    ref: `E${i + 1}`,
    kind: e.kind,
    title: e.title,
    summary: p?.summary ?? null,
    description: p?.description ?? null,
    role: p?.my_role ?? null,
    technologies: p?.technologies ?? [],
    links: [p?.repo_url, p?.demo_url, p?.video_url, e.url].filter((u): u is string => Boolean(u)),
    note: e.note,
    period: p ? [fmtMonth(p.started_on), fmtMonth(p.completed_on) ?? (p.started_on ? "ongoing" : null)].filter(Boolean).join(" to ") || null : null,
  };
}

/** Keeps the model's report inside the limits the UI and the rubric promise. */
function tidy(out: AssessmentOutput, refs: Set<string>, rubric: Parameters<typeof normaliseScores>[0]) {
  return {
    ...out,
    criteria: normaliseScores(rubric, out.criteria).map((c) => ({
      ...c,
      rationale: c.rationale ?? "Not judged: the evidence doesn’t cover this criterion.",
      evidence_refs: (c.evidence_refs ?? []).filter((r) => refs.has(r)),
    })),
    strengths: out.strengths.slice(0, 4),
    gaps: out.gaps.slice(0, 4),
    recommendations: out.recommendations.slice(0, 4),
    challenges: out.challenges.slice(0, 3),
  };
}

/**
 * Runs one AI assessment for a member's skill. The caller must already have
 * established that `userId` is the signed-in member. Everything is written
 * with the service role, because members have no write access to assessments.
 */
export async function runAssessment(userId: string, userSkillId: string): Promise<RunResult> {
  const provider = getAssessmentProvider();
  if (!provider) return { ok: false, message: "AI assessment isn’t switched on for this deployment yet." };
  const admin = supabaseAdmin();
  if (!admin) return { ok: false, message: "Assessments need the server key to be configured." };

  const { data: us } = await admin
    .from("user_skills")
    .select("id, skill_id, proficiency, skill:skills(name, category:skill_categories(name))")
    .eq("id", userSkillId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!us) return { ok: false, message: "That skill isn’t on your profile." };
  const userSkill = us as unknown as { id: string; skill_id: string; proficiency: string; skill: { name: string; category: { name: string } | null } };

  const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
  const [{ count }, { count: monthCount }, { data: plan }, { data: running }] = await Promise.all([
    admin.from("assessments").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since),
    admin.from("assessments").select("id", { count: "exact", head: true }).eq("user_id", userId).neq("status", "failed").gte("created_at", startOfMonthUtc()),
    admin.rpc("user_plan", { u: userId }),
    admin
      .from("assessments")
      .select("id")
      .eq("user_skill_id", userSkill.id)
      .eq("status", "pending")
      .gte("created_at", new Date(Date.now() - STALE_PENDING_MS).toISOString())
      .limit(1),
  ]);
  const blocked = assessmentBlock(asMemberPlan(plan), count ?? 0, monthCount ?? 0);
  if (blocked) return { ok: false, message: blocked };
  if (running?.length) return { ok: false, message: "An assessment for this skill is already running." };

  const rubric = await getActiveRubric(admin);
  if (!rubric) return { ok: false, message: "No assessment rubric is published yet." };

  const evidence = (await collectEvidence(admin, userId, userSkill)).slice(0, MAX_EVIDENCE);
  if (!evidence.length) return { ok: false, message: "Add at least one piece of evidence first." };
  const items = evidence.map(toEvidenceItem);

  const { data: created, error: insertError } = await admin
    .from("assessments")
    .insert({
      user_id: userId,
      user_skill_id: userSkill.id,
      skill_id: userSkill.skill_id,
      rubric_id: rubric.id,
      method: "ai",
      provider: provider.id,
      model: provider.model,
      evidence: evidence.map((e, i) => ({ ref: items[i].ref, kind: e.kind, title: e.title, project_id: e.project?.id ?? null, url: e.url })),
    })
    .select("id")
    .single();
  if (insertError || !created) return { ok: false, message: "We couldn’t start the assessment." };

  try {
    const raw = await provider.assess({
      skill: { name: userSkill.skill.name, category: userSkill.skill.category?.name ?? null },
      selfRating: userSkill.proficiency,
      rubric,
      evidence: items,
    });
    const result = tidy(raw, new Set(items.map((i) => i.ref)), rubric);
    const overall = overallLevel(rubric, result.criteria);
    const promoted = earnsAiLevel(result.sufficiency, overall);
    await admin
      .from("assessments")
      .update({ status: "completed", result, overall_level: overall, sufficiency: result.sufficiency, promoted, completed_at: new Date().toISOString() })
      .eq("id", created.id);
    // Only ever moves self → ai. Never touches human-reviewed or verified skills.
    if (promoted) await admin.from("user_skills").update({ evidence_level: "ai" }).eq("id", userSkill.id).eq("evidence_level", "self");
    return { ok: true, assessmentId: created.id, promoted };
  } catch (err) {
    const message = err instanceof AiUnavailableError ? err.message : "The assessment failed. Please try again.";
    if (!(err instanceof AiUnavailableError)) console.error("[assessment] failed", { id: created.id, name: (err as Error)?.name });
    await admin.from("assessments").update({ status: "failed", error: message.slice(0, 300), completed_at: new Date().toISOString() }).eq("id", created.id);
    return { ok: false, message };
  }
}
