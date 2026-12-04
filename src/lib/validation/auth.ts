import { z } from "zod";

export const email = z.string().trim().toLowerCase().max(254).email("Enter a valid email address.");

export const password = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(72, "Use 72 characters or fewer.")
  .refine((p) => new Set(p).size >= 5, "That password is too repetitive.");

export const signUpSchema = z.object({
  display_name: z.string().trim().min(1, "Tell us what to call you.").max(80),
  email,
  password,
  terms: z.literal("on", { message: "Please accept the terms to continue." }),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(200),
  next: z.string().optional(),
});

export const emailOnlySchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "The passwords don’t match.", path: ["confirm"] });
