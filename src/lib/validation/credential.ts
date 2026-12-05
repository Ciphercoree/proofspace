import { z } from "zod";
import { httpsUrl, optionalText } from "./common";

/** What an organisation fills in to offer a credential. The database adds the issuer and the status. */
export const credentialSchema = z.object({
  username: z.string().trim().toLowerCase().min(3, "Enter a PROOFSPACE username.").max(31).transform((v) => v.replace(/^@/, "")),
  title: z.string().trim().min(3, "Give the credential a title.").max(160, "Keep the title under 160 characters."),
  summary: optionalText(2000, "The description"),
  skill_id: z.union([z.literal(""), z.string().uuid()]).optional().transform((v) => v || null),
  evidence_ref: httpsUrl("Evidence link"),
  expires_on: z
    .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a full date.")])
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || new Date(`${v}T23:59:59Z`).getTime() > Date.now(), "The expiry date must be in the future."),
});
