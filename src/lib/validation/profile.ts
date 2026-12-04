import { z } from "zod";
import { ROLES } from "./inbound";
import { httpsUrl, optionalText } from "./common";

export const ACCOUNT_TYPES = ROLES;
const accountTypeIds = ROLES.map(([id]) => id) as [string, ...string[]];

export const RESERVED_USERNAMES = new Set([
  "admin", "api", "app", "auth", "dashboard", "help", "login", "logout", "me", "new", "onboarding",
  "proofspace", "root", "settings", "signup", "support", "system", "team", "u", "user", "www",
]);

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Usernames are at least 3 characters.")
  .max(30, "Usernames are at most 30 characters.")
  .regex(/^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/, "Use lowercase letters, numbers, hyphens and underscores, starting and ending with a letter or number.")
  .refine((u) => !RESERVED_USERNAMES.has(u), "That username is reserved.");

export const onboardingSchema = z.object({
  account_type: z.enum(accountTypeIds, { message: "Choose the option that fits you best." }),
  username,
  display_name: z.string().trim().min(1, "Tell us what to call you.").max(80),
  headline: optionalText(120, "Headline"),
  skills: z.array(z.string().uuid()).max(15, "Pick up to 15 skills for now.").default([]),
});

export const profileSchema = z.object({
  username,
  display_name: z.string().trim().min(1, "Tell us what to call you.").max(80),
  headline: optionalText(120, "Headline"),
  bio: optionalText(2000, "Bio"),
  location: optionalText(80, "Location"),
  website: httpsUrl("Website"),
  github_username: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v.replace(/^@/, "")))
    .nullable()
    .optional()
    .refine((v) => !v || /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(v), "That isn’t a valid GitHub username."),
  account_type: z.enum(accountTypeIds),
  visibility: z.enum(["public", "private"]),
  open_to_work: z.boolean(),
});
