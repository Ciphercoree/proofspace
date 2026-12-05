"use client";

import { motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Loader2 } from "lucide-react";
import type { SubmitState } from "./useInboundSubmit";

export function SubmitButton({ state, label }: { state: SubmitState; label: string }) {
  const busy = state.status === "submitting";
  return (
    <button
      type="submit"
      disabled={busy}
      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-volt-fill px-6 py-4 text-sm font-semibold text-volt-ink transition-shadow hover:shadow-[0_12px_36px_-10px_var(--volt)] disabled:cursor-wait disabled:opacity-70 sm:w-auto"
    >
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {busy ? "Sending…" : label}
    </button>
  );
}

export function ErrorBanner({ state }: { state: SubmitState }) {
  if (state.status !== "error") return null;
  return (
    <div role="alert" className="flex gap-3 rounded-2xl border border-danger/40 bg-danger/[0.07] p-4 text-sm">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
      <div>
        <p className="font-semibold">{state.unavailable ? "Not connected yet" : "That didn’t go through"}</p>
        <p className="mt-1 text-fg-muted">{state.message}</p>
      </div>
    </div>
  );
}

export function SuccessPanel({ title, body }: { title: string; body: string }) {
  const reduce = useReducedMotion();
  return (
    <div role="status" className="flex flex-col items-center py-10 text-center">
      <svg viewBox="0 0 64 64" className="size-20" aria-hidden fill="none">
        <motion.circle cx="32" cy="32" r="29" stroke="var(--ev-verified)" strokeWidth="2"
          initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
        <motion.path d="M20 33 28.5 41 45 23" stroke="var(--ev-verified)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
          initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.45, duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />
      </svg>
      <h2 className="mt-6 text-2xl font-bold">{title}</h2>
      <p className="mt-2 max-w-sm text-fg-muted">{body}</p>
    </div>
  );
}
