import type { VerificationMethod } from "@/lib/db/types";

/** How each verification method is named everywhere, with what it does and doesn't show. */
export const METHOD_LABEL: Record<VerificationMethod, { label: string; means: string }> = {
  github_repo: {
    label: "Repository check",
    means: "The account holder could commit to this GitHub repository when it was checked. It doesn’t show who wrote the code.",
  },
  human_review: {
    label: "Human review",
    means: "A named PROOFSPACE reviewer read the evidence and recorded a judgement. It’s an opinion on the evidence, not an accreditation.",
  },
  org_credential: {
    label: "Organisation credential",
    means: "The named organisation confirmed this. PROOFSPACE shows what they said; it didn’t check it itself.",
  },
};

/** How PROOFSPACE confirmed an organisation's identity. Set by platform staff only. */
export const ORG_VERIFY_METHOD: Record<"domain" | "registry" | "documents", string> = {
  domain: "confirmed control of its website’s domain",
  registry: "checked against an official business or charity register",
  documents: "reviewed official registration documents",
};

/** Whether an expiry date has passed. Kept out of components, which must render purely. */
export function hasExpired(expiresAt: string | null | undefined, now = new Date()) {
  return Boolean(expiresAt && new Date(expiresAt).getTime() <= now.getTime());
}
