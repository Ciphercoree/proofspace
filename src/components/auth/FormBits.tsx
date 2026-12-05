"use client";

import { useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import type { FormState } from "@/lib/validation/common";

export function TextField({
  label,
  name,
  state,
  type = "text",
  autoComplete,
  hint,
  optional,
  defaultValue,
  maxLength,
  placeholder,
  prefix,
  textarea,
  rows = 4,
}: {
  label: string;
  name: string;
  state?: FormState;
  type?: string;
  autoComplete?: string;
  hint?: string;
  optional?: boolean;
  defaultValue?: string | null;
  maxLength?: number;
  placeholder?: string;
  prefix?: string;
  textarea?: boolean;
  rows?: number;
}) {
  const id = useId();
  const [reveal, setReveal] = useState(false);
  const error = state?.fields?.[name];
  const value = state?.values?.[name] ?? defaultValue ?? "";
  const describedBy = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
  const isPassword = type === "password";
  const common = {
    id,
    name,
    defaultValue: value,
    maxLength,
    placeholder,
    autoComplete,
    "aria-invalid": Boolean(error),
    "aria-describedby": describedBy,
  };

  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between text-sm font-semibold">
        {label}
        {optional && <span className="font-normal text-fg-faint">Optional</span>}
      </label>
      {textarea ? (
        <textarea {...common} rows={rows} className="field resize-y" key={value} />
      ) : (
        prefix ? (
          <div className="field flex items-center gap-0.5 !py-0 focus-within:border-volt-bright focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--volt)_22%,transparent)]">
            <span className="pointer-events-none font-mono text-sm text-fg-faint">{prefix}</span>
            <input {...common} key={value} type={type} className="min-w-0 flex-1 bg-transparent py-3.5 outline-none" />
          </div>
        ) : (
          <div className="relative flex items-center">
            <input
              {...common}
              key={isPassword ? undefined : value}
              type={isPassword && reveal ? "text" : type}
              className={`field ${isPassword ? "pr-12" : ""}`}
            />
            {isPassword && (
              <button
                type="button"
                onClick={() => setReveal((r) => !r)}
                aria-label={reveal ? "Hide password" : "Show password"}
                aria-pressed={reveal}
                className="absolute right-2 grid size-9 place-items-center rounded-lg text-fg-faint hover:text-fg"
              >
                {reveal ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            )}
          </div>
        )
      )}
      {hint && !error && <p id={`${id}-h`} className="mt-1.5 text-xs text-fg-faint">{hint}</p>}
      {error && <p id={`${id}-e`} className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

export function Submit({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-volt-fill px-6 py-3.5 text-sm font-semibold text-volt-ink transition-shadow hover:shadow-[0_12px_36px_-10px_var(--volt)] disabled:cursor-wait disabled:opacity-70 ${className}`}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  const good = state.ok;
  return (
    <div
      role={good ? "status" : "alert"}
      className={`flex gap-3 rounded-2xl border p-4 text-sm ${good ? "border-ev-verified/40 bg-ev-verified/[0.07]" : "border-danger/40 bg-danger/[0.07]"}`}
    >
      {good ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ev-verified" aria-hidden />
      ) : (
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
      )}
      <p>{state.message}</p>
    </div>
  );
}
