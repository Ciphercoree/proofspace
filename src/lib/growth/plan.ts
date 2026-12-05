/**
 * Roadmap gap analysis. Pure and deterministic: the same skills and evidence
 * always give the same plan, so members can see exactly why each step exists.
 *
 * For every skill a target role needs, there are three stages:
 *   learn  → the skill is on your profile
 *   build  → at least one piece of evidence backs it
 *   assess → it has been assessed (AI-assessed or higher)
 * A stage is "met" only when the data says so. Nothing is inferred.
 */
import type { EvidenceLevel } from "@/lib/evidence";

export type RoleSkill = { skill_id: string; name: string; importance: "core" | "supporting"; target: string };
export type HeldSkill = { skill_id: string; proficiency: string; evidence_level: EvidenceLevel; evidence_count: number };
export type GapKind = "learn" | "build" | "assess";

export type PlannedMilestone = {
  skill_id: string;
  kind: GapKind;
  title: string;
  detail: string;
  position: number;
  met: boolean;
};

export type SkillStage = 0 | 1 | 2 | 3;

/** 0 = not on profile · 1 = on profile · 2 = evidenced · 3 = assessed or better. */
export function stageOf(held: HeldSkill | undefined): SkillStage {
  if (!held) return 0;
  if (held.evidence_level !== "self") return 3;
  if (held.evidence_count > 0) return 2;
  return 1;
}

export function planRoadmap(roleSkills: RoleSkill[], held: HeldSkill[]): PlannedMilestone[] {
  const mine = new Map(held.map((h) => [h.skill_id, h]));
  const ordered = [...roleSkills].sort((a, b) => (a.importance === b.importance ? 0 : a.importance === "core" ? -1 : 1));
  const out: PlannedMilestone[] = [];
  ordered.forEach((rs, i) => {
    const stage = stageOf(mine.get(rs.skill_id));
    const base = i * 3;
    out.push(
      {
        skill_id: rs.skill_id,
        kind: "learn",
        title: `Start on ${rs.name}`,
        detail: `Learn the fundamentals, then add ${rs.name} to your skills. This role expects ${rs.target} level${rs.importance === "core" ? " and treats it as core" : ""}.`,
        position: base,
        met: stage >= 1,
      },
      {
        skill_id: rs.skill_id,
        kind: "build",
        title: `Show ${rs.name} in real work`,
        detail: `Build something that uses ${rs.name}, write up what you did and why, and link it to the skill as evidence.`,
        position: base + 1,
        met: stage >= 2,
      },
      {
        skill_id: rs.skill_id,
        kind: "assess",
        title: `Get ${rs.name} assessed`,
        detail: `Request an assessment against the published rubric. It reads your evidence and tells you what it shows and what’s missing.`,
        position: base + 2,
        met: stage >= 3,
      },
    );
  });
  return out;
}

/** Share of the role's skills at each stage, weighting core skills double. */
export function readiness(roleSkills: RoleSkill[], held: HeldSkill[]) {
  const mine = new Map(held.map((h) => [h.skill_id, h]));
  let weight = 0;
  let score = 0;
  const counts = { total: roleSkills.length, onProfile: 0, evidenced: 0, assessed: 0 };
  for (const rs of roleSkills) {
    const w = rs.importance === "core" ? 2 : 1;
    const stage = stageOf(mine.get(rs.skill_id));
    weight += w * 3;
    score += w * stage;
    if (stage >= 1) counts.onProfile++;
    if (stage >= 2) counts.evidenced++;
    if (stage >= 3) counts.assessed++;
  }
  return { percent: weight ? Math.round((score / weight) * 100) : 0, ...counts };
}
