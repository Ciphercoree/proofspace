import "server-only";
import { AnthropicAssessmentProvider } from "./providers/anthropic";
import type { AssessmentProvider } from "./types";

/**
 * Picks the assessment provider from AI_PROVIDER (default "anthropic").
 * Returns null when it isn't configured, so the UI can say so honestly.
 * To add a vendor: implement AssessmentProvider in ./providers and add a case.
 */
export function getAssessmentProvider(): AssessmentProvider | null {
  switch (process.env.AI_PROVIDER || "anthropic") {
    case "anthropic":
      return AnthropicAssessmentProvider.configured() ? new AnthropicAssessmentProvider() : null;
    default:
      return null;
  }
}

export const assessmentsEnabled = () => getAssessmentProvider() !== null;
