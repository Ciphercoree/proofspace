import { z } from "zod";
import { httpsUrl, optionalText } from "./common";

const date = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .refine((v) => !v || /^\d{4}-\d{2}(-\d{2})?$/.test(v), "Use a valid date.")
  .transform((v) => (v && v.length === 7 ? `${v}-01` : v));

export const projectSchema = z
  .object({
    title: z.string().trim().min(1, "Give the project a title.").max(120),
    summary: optionalText(280, "Summary"),
    description: optionalText(20000, "Description"),
    my_role: optionalText(120, "Your role"),
    repo_url: httpsUrl("Repository link"),
    demo_url: httpsUrl("Demo link"),
    video_url: httpsUrl("Video link"),
    technologies: z
      .string()
      .default("")
      .transform((v) =>
        [...new Set(v.split(",").map((t) => t.trim()).filter(Boolean))].map((t) => t.slice(0, 40)),
      )
      .refine((a) => a.length <= 20, "List up to 20 technologies."),
    started_on: date,
    completed_on: date,
    skills: z.array(z.string().uuid()).max(12, "Link up to 12 skills.").default([]),
    // A checkbox: present ("on") when ticked, absent otherwise.
    allow_comments: z.preprocess((v) => v === "on" || v === true, z.boolean()),
  })
  .refine((v) => !v.started_on || !v.completed_on || v.completed_on >= v.started_on, {
    message: "The end date can’t be before the start date.",
    path: ["completed_on"],
  });

export type ProjectInput = z.infer<typeof projectSchema>;

export const UPLOAD_RULES = {
  image: { types: ["image/png", "image/jpeg", "image/webp", "image/gif"], max: 5 * 1024 * 1024 },
  document: { types: ["application/pdf"], max: 10 * 1024 * 1024 },
  avatar: { types: ["image/png", "image/jpeg", "image/webp"], max: 2 * 1024 * 1024 },
} as const;

export const assetSchema = z.object({
  project_id: z.string().uuid(),
  storage_path: z.string().min(1).max(300),
  file_name: z.string().trim().min(1).max(200),
  kind: z.enum(["image", "document"]),
  caption: optionalText(200, "Caption"),
});

export const skillAddSchema = z.object({
  skill_id: z.string().uuid().optional(),
  custom_name: z.string().trim().max(60).optional(),
  proficiency: z.enum(["beginner", "intermediate", "advanced", "expert"]).default("beginner"),
});
