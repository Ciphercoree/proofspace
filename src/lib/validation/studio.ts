import { z } from "zod";
import { CATEGORY_KEYS, WORK_MODE_KEYS } from "@/lib/opportunities";
import { httpsUrl, optionalText } from "@/lib/validation/common";

export const ORG_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"] as const;

export const orgSchema = z.object({
  name: z.string().trim().min(2, "Use at least 2 characters.").max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/, "3–50 characters: lowercase letters, numbers and hyphens."),
  tagline: optionalText(140, "Tagline"),
  about: optionalText(4000, "About"),
  website: httpsUrl("Website"),
  location: optionalText(80, "Location"),
  size: z
    .enum(["", ...ORG_SIZES])
    .optional()
    .transform((v) => (v ? v : null)),
});

export const opportunitySchema = z.object({
  title: z.string().trim().min(3, "Use at least 3 characters.").max(120),
  category: z.enum(CATEGORY_KEYS as [string, ...string[]], { message: "Pick a category." }),
  summary: z.string().trim().min(10, "Write at least a sentence.").max(280, "Keep the summary to 280 characters."),
  description: optionalText(10000, "Description"),
  location: optionalText(80, "Location"),
  work_mode: z.enum(WORK_MODE_KEYS as [string, ...string[]]),
  compensation: optionalText(120, "Compensation"),
  deadline: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date."),
});
