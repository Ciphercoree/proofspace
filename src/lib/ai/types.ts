import { z } from "zod";
import type { Rubric } from "@/lib/assessment/rubric";
import { SUFFICIENCY } from "@/lib/assessment/rubric";

/**
 * Provider-independent contract for AI skill assessment. The rest of the
 * platform only knows this interface; swapping models or vendors means
 * adding an adapter in ./providers and selecting it with AI_PROVIDER.
 */

export type EvidenceItem = {
  /** Stable reference the model must cite, e.g. "E1". */
  ref: string;
  kind: "project" | "link" | "note";
  title: string;
  summary?: string | null;
  description?: string | null;
  role?: string | null;
  technologies?: string[];
  links?: string[];
  note?: string | null;
  period?: string | null;
};

export type AssessmentInput = {
  skill: { name: string; category: string | null };
  selfRating: string;
  rubric: Rubric;
  evidence: EvidenceItem[];
};

export const AssessmentOutputSchema = z.object({
  sufficiency: z
    .enum(SUFFICIENCY)
    .describe("How much the evidence lets you judge this skill. Use 'insufficient' when it barely relates to the skill."),
  summary: z.string().describe("Two or three sentences, addressed to the member, on what the evidence shows about this skill."),
  criteria: z
    .array(
      z.object({
        criterion_id: z.string().describe("The id of a rubric criterion, exactly as given."),
        level: z.number().int().nullable().describe("1 to 4, matching the rubric's level descriptions. Null if the evidence says nothing about this criterion."),
        rationale: z.string().describe("One or two sentences justifying the level, grounded in the evidence."),
        evidence_refs: z.array(z.string()).describe("Refs (like E1) of the evidence items this judgement rests on."),
      }),
    )
    .describe("One entry per rubric criterion."),
  strengths: z.array(z.string()).describe("Up to 4 specific strengths visible in the evidence."),
  gaps: z
    .array(z.object({ title: z.string(), explanation: z.string() }))
    .describe("Up to 4 capabilities the evidence does not yet show, and why they matter for this skill."),
  recommendations: z.array(z.string()).describe("Up to 4 concrete, practical next steps."),
  challenges: z
    .array(
      z.object({
        title: z.string().describe("A short name for a practical project or exercise."),
        brief: z.string().describe("Two or three sentences: what to build or do, and what it would demonstrate."),
        difficulty: z.enum(["starter", "stretch", "advanced"]),
      }),
    )
    .describe("2 or 3 challenges that would produce stronger evidence for the gaps."),
  limitations: z.string().describe("What this assessment could not judge, e.g. links that were not opened or claims that cannot be checked from text."),
});
export type AssessmentOutput = z.infer<typeof AssessmentOutputSchema>;

export interface AssessmentProvider {
  /** Short provider id stored with every assessment, e.g. "anthropic". */
  readonly id: string;
  /** Model identifier stored with every assessment. */
  readonly model: string;
  assess(input: AssessmentInput): Promise<AssessmentOutput>;
}

/** A user-safe failure: the message can be shown as-is. */
export class AiUnavailableError extends Error {}
