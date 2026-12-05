/**
 * Rubric types and scoring. Pure functions, shared by server and client.
 *
 * The model only judges each criterion against the published rubric. The
 * overall level, and whether a skill moves up the evidence ladder, are then
 * computed here by fixed, inspectable rules rather than left to the model.
 */

export type RubricCriterion = {
  id: string;
  name: string;
  description: string;
  weight: number;
  levels: [string, string, string, string];
};

export type Rubric = {
  id: string;
  slug: string;
  version: number;
  title: string;
  description: string;
  criteria: RubricCriterion[];
};

export const SUFFICIENCY = ["insufficient", "limited", "adequate", "strong"] as const;
export type Sufficiency = (typeof SUFFICIENCY)[number];

export const SUFFICIENCY_LABEL: Record<Sufficiency, string> = {
  insufficient: "Not enough evidence",
  limited: "Limited evidence",
  adequate: "Adequate evidence",
  strong: "Strong evidence",
};

export const LEVEL_LABEL: Record<1 | 2 | 3 | 4, string> = {
  1: "Emerging",
  2: "Developing",
  3: "Proficient",
  4: "Advanced",
};

export type CriterionScore = { criterion_id: string; level: number | null };

/**
 * Weighted mean of the criteria that were scored, rounded to the nearest
 * level. Returns null when less than half of the rubric's weight was scored:
 * too little to say anything overall.
 */
export function overallLevel(rubric: Pick<Rubric, "criteria">, scores: CriterionScore[]): 1 | 2 | 3 | 4 | null {
  const byId = new Map(scores.map((s) => [s.criterion_id, s.level]));
  let total = 0;
  let scoredWeight = 0;
  let sum = 0;
  for (const c of rubric.criteria) {
    total += c.weight;
    const level = byId.get(c.id);
    if (typeof level === "number" && level >= 1 && level <= 4) {
      scoredWeight += c.weight;
      sum += level * c.weight;
    }
  }
  if (!total || scoredWeight * 2 < total) return null;
  return Math.min(4, Math.max(1, Math.round(sum / scoredWeight))) as 1 | 2 | 3 | 4;
}

/**
 * A skill becomes "AI-assessed" only when the evidence was judged at least
 * adequate AND the work reached at least "Developing". Anything less is
 * still recorded and shown to the member, but the label does not change.
 */
export function earnsAiLevel(sufficiency: Sufficiency, overall: number | null): boolean {
  return (sufficiency === "adequate" || sufficiency === "strong") && overall !== null && overall >= 2;
}

/** Keeps only known criteria, clamps levels to 1–4, and fills unscored ones with null. */
export function normaliseScores<T extends { criterion_id: string; level: number | null }>(
  rubric: Pick<Rubric, "criteria">,
  scores: T[],
): (T & { level: number | null })[] {
  const byId = new Map(scores.map((s) => [s.criterion_id, s]));
  return rubric.criteria.map((c) => {
    const s = byId.get(c.id);
    const level = s && typeof s.level === "number" && Number.isFinite(s.level) ? Math.min(4, Math.max(1, Math.round(s.level))) : null;
    return { ...(s ?? ({ criterion_id: c.id } as T)), criterion_id: c.id, level };
  });
}
