"use client";

import { useState } from "react";
import type { z } from "zod";
import { fieldErrors } from "@/lib/validation/inbound";

export type SubmitState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success"; duplicate?: boolean }
  | { status: "error"; message: string; unavailable?: boolean };

/**
 * Validates with the same Zod schema the server uses (for instant feedback),
 * then posts to /api/inbound. The server validates again: the client check is
 * a convenience, never the security boundary.
 */
export function useInboundSubmit<S extends z.ZodType>(schema: S) {
  const [state, setState] = useState<SubmitState>({ status: "idle" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (data: unknown) => {
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setState({ status: "idle" });
      return false;
    }
    setErrors({});
    setState({ status: "submitting" });
    try {
      const res = await fetch("/api/inbound", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string; fields?: Record<string, string>; duplicate?: boolean };
      if (res.ok) {
        setState({ status: "success", duplicate: json.duplicate });
        return true;
      }
      if (json.fields) setErrors(json.fields);
      setState({
        status: "error",
        message: json.message ?? "Something went wrong. Please try again.",
        unavailable: res.status === 503,
      });
    } catch {
      setState({ status: "error", message: "We couldn’t reach the server. Check your connection and try again." });
    }
    return false;
  };

  const clearError = (field: string) =>
    setErrors((e) => {
      if (!e[field]) return e;
      const next = { ...e };
      delete next[field];
      return next;
    });

  return { state, errors, submit, clearError };
}
