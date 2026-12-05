/**
 * The evidence ladder: the single source of truth for how PROOFSPACE talks about
 * how much a skill claim is backed up. Every badge, colour and label in the
 * product comes from here, so the meaning of "verified" can never drift.
 */
export const EVIDENCE_LEVELS = ["self", "ai", "review", "verified"] as const;
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

export const evidence: Record<
  EvidenceLevel,
  { label: string; short: string; color: string; summary: string; detail: string }
> = {
  self: {
    label: "Self-reported",
    short: "Claimed",
    color: "var(--ev-self)",
    summary: "You say you have this skill.",
    detail:
      "The starting point. A self-reported skill is shown as an outline: it is honest about being a claim, and it is never presented as more.",
  },
  ai: {
    label: "AI-assessed",
    short: "Assessed",
    color: "var(--ev-ai)",
    summary: "Your work was evaluated against a published rubric.",
    detail:
      "An automated assessment of submitted evidence against an explicit rubric. You see every criterion and every score. It is guidance, not a credential.",
  },
  review: {
    label: "Human-reviewed",
    short: "Reviewed",
    color: "var(--ev-review)",
    summary: "A named person reviewed the evidence and recorded a judgement.",
    detail:
      "A named reviewer examined the work and recorded their judgement. The record shows who reviewed it and when.",
  },
  verified: {
    label: "Verified",
    short: "Verified",
    color: "var(--ev-verified)",
    summary: "A specific fact was independently confirmed.",
    detail:
      "Something concrete was checked, such as repository ownership or an organisation-issued credential. Every verification names its method, issuer, date and expiry.",
  },
};
