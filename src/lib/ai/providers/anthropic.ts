import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { ASSESSOR_SYSTEM, renderAssessmentRequest } from "../prompt";
import { AiUnavailableError, AssessmentOutputSchema, type AssessmentInput, type AssessmentOutput, type AssessmentProvider } from "../types";

/** Claude adapter. Credentials come from ANTHROPIC_API_KEY on the server. */
export class AnthropicAssessmentProvider implements AssessmentProvider {
  readonly id = "anthropic";
  readonly model: string;
  private client: Anthropic;

  constructor(model = process.env.AI_MODEL || "claude-opus-5-5") {
    this.model = model;
    this.client = new Anthropic({ timeout: 120_000, maxRetries: 1 });
  }

  static configured() {
    return Boolean(process.env.ANTHROPIC_API_KEY);
  }

  async assess(input: AssessmentInput): Promise<AssessmentOutput> {
    let response;
    try {
      response = await this.client.messages.parse({
        model: this.model,
        max_tokens: 16000,
        output_config: { effort: "medium", format: zodOutputFormat(AssessmentOutputSchema) },
        system: ASSESSOR_SYSTEM,
        messages: [{ role: "user", content: renderAssessmentRequest(input) }],
      });
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) throw new AiUnavailableError("The assessment service is busy. Please try again in a few minutes.");
      if (err instanceof Anthropic.AuthenticationError) throw new AiUnavailableError("The assessment service isn’t configured correctly.");
      if (err instanceof Anthropic.APIError) throw new AiUnavailableError("The assessment service returned an error. Please try again.");
      throw new AiUnavailableError("We couldn’t reach the assessment service. Please try again.");
    }
    if (response.stop_reason === "refusal") throw new AiUnavailableError("The assessment service declined to assess this evidence.");
    if (response.stop_reason === "max_tokens") throw new AiUnavailableError("The assessment was cut short. Please try again.");
    const parsed = response.parsed_output;
    if (!parsed) throw new AiUnavailableError("The assessment service returned an unreadable answer.");
    return parsed;
  }
}
