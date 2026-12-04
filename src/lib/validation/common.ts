import { z } from "zod";

/** Empty strings from forms become undefined, so optional fields stay optional. */
export const optionalText = (max: number, label = "This field") =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

/** https:// URLs only. No javascript:, data: or plain http. */
export const httpsUrl = (label = "Link") =>
  z
    .string()
    .trim()
    .max(300, `${label} is too long.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .refine((v) => {
      if (!v) return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:" && Boolean(u.hostname.includes("."));
      } catch {
        return false;
      }
    }, `${label} must be a full https:// address.`);

export type FormState = {
  ok?: boolean;
  message?: string;
  fields?: Record<string, string>;
  values?: Record<string, string>;
};

export function zodFields(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

/** Reads FormData into a plain object of strings (first value per key). */
export function formToObject(fd: FormData): Record<string, string> {
  const o: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !(k in o)) o[k] = v;
  return o;
}
