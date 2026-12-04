"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { earlyAccessSchema, ROLES } from "@/lib/validation/inbound";
import { Field, Honeypot } from "./Field";
import { ErrorBanner, SubmitButton, SuccessPanel } from "./FormStatus";
import { useInboundSubmit } from "./useInboundSubmit";

export function EarlyAccessForm() {
  const params = useSearchParams();
  const plan = params.get("plan") === "pro" ? "pro" : "free";
  const { state, errors, submit, clearError } = useInboundSubmit(earlyAccessSchema);

  if (state.status === "success") {
    return (
      <SuccessPanel
        title={state.duplicate ? "You’re already on the list." : "You’re on the list."}
        body="We’ll email you when accounts open. That’s the only email we’ll send unless you ask for more."
      />
    );
  }

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await submit({
      kind: "early_access",
      name: f.get("name"),
      email: f.get("email"),
      role: f.get("role") ?? "",
      plan,
      consent: f.get("consent") === "on",
      website: f.get("website") ?? "",
    });
  };

  return (
    <form noValidate onSubmit={onSubmit} onChange={(e) => clearError((e.target as unknown as HTMLInputElement).name)} className="relative space-y-6">
      <Honeypot />
      <Field label="Name" name="name" error={errors.name}>
        {(p) => <input {...p} className="field" autoComplete="name" maxLength={80} />}
      </Field>
      <Field label="Email" name="email" error={errors.email}>
        {(p) => <input {...p} type="email" className="field" autoComplete="email" maxLength={254} />}
      </Field>
      <fieldset aria-describedby={errors.role ? "role-err" : undefined}>
        <legend className="mb-3 text-sm font-semibold">Which describes you best?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLES.map(([id, label]) => (
            <label key={id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line-strong px-4 py-3 text-sm transition-colors hover:border-fg/40 has-[:checked]:border-volt has-[:checked]:bg-volt/[0.08] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-volt-bright">
              <input type="radio" name="role" value={id} className="size-4 accent-[var(--volt)]" />
              {label}
            </label>
          ))}
        </div>
        {errors.role && <p id="role-err" className="mt-1.5 text-xs font-medium text-danger">{errors.role}</p>}
      </fieldset>
      <div>
        <label className="flex cursor-pointer items-start gap-3 text-sm text-fg-muted">
          <input type="checkbox" name="consent" className="mt-0.5 size-4 accent-[var(--volt)]" aria-invalid={!!errors.consent}
            aria-describedby={errors.consent ? "consent-err" : undefined} />
          <span>
            Email me when PROOFSPACE accounts open. I’ve read the{" "}
            <Link href="/legal/privacy" className="text-volt-bright underline underline-offset-2">privacy policy</Link>.
          </span>
        </label>
        {errors.consent && <p id="consent-err" className="mt-1.5 text-xs font-medium text-danger">{errors.consent}</p>}
      </div>
      {plan === "pro" && (
        <p className="rounded-xl bg-volt/[0.08] px-4 py-3 text-sm text-fg-muted">You’re joining the <strong className="text-fg">Pro</strong> waitlist. Nothing will be charged.</p>
      )}
      <ErrorBanner state={state} />
      <SubmitButton state={state} label="Join early access" />
    </form>
  );
}
