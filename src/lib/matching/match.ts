/**
 * Opportunity matching and talent ranking. Pure and deterministic.
 *
 * Both directions use only two inputs: which skills a person has on their
 * profile, and how much evidence backs each one (the evidence ladder). Nothing
 * else about a person is read, so nothing else can influence a match: no name,
 * age, gender, location, photo, school or any other personal characteristic.
 * Every score comes with the line-by-line reasons that produced it.
 */
import { evidence, type EvidenceLevel } from "@/lib/evidence";

export type Importance = "required" | "nice";
export type OppSkill = { skill_id: string; name: string; importance: Importance };
export type HeldSkill = { skill_id: string; evidence_level: EvidenceLevel; evidence_count: number };

/** How far along a held skill is, from the member's own point of view. */
export type MatchStage = "missing" | "claimed" | "evidenced" | "assessed";

export const STAGE_VALUE: Record<MatchStage, number> = { missing: 0, claimed: 0.35, evidenced: 0.65, assessed: 1 };
export const IMPORTANCE_WEIGHT: Record<Importance, number> = { required: 2, nice: 1 };

export function matchStage(held: HeldSkill | undefined): MatchStage {
  if (!held) return "missing";
  if (held.evidence_level !== "self") return "assessed";
  return held.evidence_count > 0 ? "evidenced" : "claimed";
}

const STAGE_REASON: Record<MatchStage, string> = {
  missing: "not on your profile yet",
  claimed: "on your profile, no evidence yet",
  evidenced: "backed by evidence you linked",
  assessed: "assessed against the rubric",
};

export type MatchLine = OppSkill & { stage: MatchStage; reason: string; earned: number; possible: number };
export type OpportunityMatch = {
  /** 0–100, or null when the listing names no skills (nothing to match on). */
  score: number | null;
  requiredTotal: number;
  requiredHeld: number;
  lines: MatchLine[];
  summary: string;
};

export function matchOpportunity(oppSkills: OppSkill[], held: HeldSkill[]): OpportunityMatch {
  const mine = new Map(held.map((h) => [h.skill_id, h]));
  const ordered = [...oppSkills].sort(
    (a, b) => IMPORTANCE_WEIGHT[b.importance] - IMPORTANCE_WEIGHT[a.importance] || a.name.localeCompare(b.name),
  );
  let earned = 0;
  let possible = 0;
  const lines = ordered.map((s): MatchLine => {
    const stage = matchStage(mine.get(s.skill_id));
    const w = IMPORTANCE_WEIGHT[s.importance];
    const e = w * STAGE_VALUE[stage];
    earned += e;
    possible += w;
    return { ...s, stage, reason: STAGE_REASON[stage], earned: round1(e), possible: w };
  });
  const required = lines.filter((l) => l.importance === "required");
  const requiredHeld = required.filter((l) => l.stage !== "missing").length;
  if (possible === 0) {
    return { score: null, requiredTotal: 0, requiredHeld: 0, lines, summary: "This listing doesn’t name specific skills." };
  }
  const score = Math.round((earned / possible) * 100);
  const summary =
    required.length === 0
      ? `You have ${lines.filter((l) => l.stage !== "missing").length} of ${lines.length} listed skills.`
      : `You have ${requiredHeld} of ${required.length} required skill${required.length === 1 ? "" : "s"}.`;
  return { score, requiredTotal: required.length, requiredHeld, lines, summary };
}

/* ── Talent discovery ─────────────────────────────────────────────────────── */

/** Points per skill by evidence level. Higher rungs mean more independent checking. */
export const LADDER_POINTS: Record<EvidenceLevel, number> = { self: 1, ai: 2, review: 3, verified: 4 };
const LADDER_ORDER: EvidenceLevel[] = ["self", "ai", "review", "verified"];

export type QuerySkill = { skill_id: string; name: string };
export type Candidate = {
  user_id: string;
  username: string;
  skills: { skill_id: string; evidence_level: EvidenceLevel }[];
  /** Published projects tagged with at least one of the searched skills. */
  projects_with_skills: number;
};
export type RankedCandidate = {
  user_id: string;
  username: string;
  matched: number;
  total: number;
  points: number;
  reasons: string[];
};

export function atLeast(level: EvidenceLevel, min: EvidenceLevel) {
  return LADDER_ORDER.indexOf(level) >= LADDER_ORDER.indexOf(min);
}

/**
 * Orders people by how many searched skills they show at or above `min`, then
 * by the evidence behind them, then by related published projects. Ties are
 * broken alphabetically by username so the order is stable and arbitrary in a
 * way nobody can game. People with none of the skills are left out.
 */
export function rankCandidates(query: QuerySkill[], candidates: Candidate[], min: EvidenceLevel = "self"): RankedCandidate[] {
  if (query.length === 0) return [];
  const out: RankedCandidate[] = [];
  for (const c of candidates) {
    const theirs = new Map(c.skills.map((s) => [s.skill_id, s.evidence_level]));
    let matched = 0;
    let points = 0;
    const reasons: string[] = [];
    for (const q of query) {
      const lvl = theirs.get(q.skill_id);
      if (lvl && atLeast(lvl, min)) {
        matched += 1;
        points += LADDER_POINTS[lvl];
        reasons.push(`${q.name}: ${evidence[lvl].label} (+${LADDER_POINTS[lvl]})`);
      } else if (lvl) {
        reasons.push(`${q.name}: ${evidence[lvl].label}, below the minimum you set`);
      } else {
        reasons.push(`${q.name}: not on their profile`);
      }
    }
    if (matched === 0) continue;
    if (c.projects_with_skills > 0) {
      reasons.push(`${c.projects_with_skills} published project${c.projects_with_skills === 1 ? "" : "s"} using these skills`);
    }
    out.push({ user_id: c.user_id, username: c.username, matched, total: query.length, points, reasons });
  }
  const proj = new Map(candidates.map((c) => [c.user_id, c.projects_with_skills]));
  return out.sort(
    (a, b) =>
      b.matched - a.matched ||
      b.points - a.points ||
      (proj.get(b.user_id) ?? 0) - (proj.get(a.user_id) ?? 0) ||
      a.username.localeCompare(b.username),
  );
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}
