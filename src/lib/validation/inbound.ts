import { z } from "zod";

export const ROLES = [
  ["student", "Student"],
  ["beginner", "Beginner / career changer"],
  ["professional", "Professional"],
  ["freelancer", "Freelancer"],
  ["developer", "Developer"],
  ["designer", "Designer"],
  ["recruiter", "Recruiter"],
  ["employer", "Employer / hiring manager"],
  ["organization", "Organisation / institution"],
] as const;

export const TOPICS = [
  ["general", "General question"],
  ["employer", "Hiring with PROOFSPACE"],
  ["enterprise", "Enterprise or institution"],
  ["partnership", "Partnership"],
  ["press", "Press"],
  ["feedback", "Product feedback"],
  ["verification", "Organisation verification"],
] as const;

const roleIds = ROLES.map(([id]) => id) as [string, ...string[]];
const topicIds = TOPICS.map(([id]) => id) as [string, ...string[]];

const email = z.string().trim().toLowerCase().max(254, "That email is too long.").email("Enter a valid email address.");
const name = z.string().trim().min(1, "Please tell us your name.").max(80, "Please keep your name under 80 characters.");
// Honeypot: humans never see this field, so it must stay empty.
const website = z.string().max(0).optional().default("");

export const contactSchema = z.object({
  kind: z.literal("contact"),
  name,
  email,
  topic: z.enum(topicIds, { message: "Choose a topic." }),
  organization: z.string().trim().max(120).optional().default(""),
  message: z
    .string()
    .trim()
    .min(20, "Please write at least 20 characters so we can help.")
    .max(4000, "Please keep your message under 4,000 characters."),
  website,
});

export const earlyAccessSchema = z.object({
  kind: z.literal("early_access"),
  name,
  email,
  role: z.enum(roleIds, { message: "Choose the option that fits you best." }),
  plan: z.enum(["free", "pro"]).optional().default("free"),
  consent: z.literal(true, { message: "Please confirm so we can email you." }),
  website,
});

export const inboundSchema = z.discriminatedUnion("kind", [contactSchema, earlyAccessSchema]);
export type Inbound = z.infer<typeof inboundSchema>;

/** Flattens Zod issues to { field: firstMessage } for inline form errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
