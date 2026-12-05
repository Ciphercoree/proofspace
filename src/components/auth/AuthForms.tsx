"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { requestPasswordReset, resendVerification, signIn, signUp, updatePassword } from "@/app/(auth)/actions";
import { safeNext } from "@/lib/slug";
import type { FormState } from "@/lib/validation/common";
import { FormMessage, Submit, TextField } from "./FormBits";

const initial: FormState = {};

export function LoginForm() {
  const params = useSearchParams();
  const [state, action] = useActionState(signIn, initial);
  const linkError = params.get("error") === "link";
  return (
    <form action={action} noValidate className="space-y-5">
      <input type="hidden" name="next" value={safeNext(params.get("next"))} />
      {linkError && !state.message && (
        <FormMessage state={{ message: "That link is invalid or has expired. Sign in, or request a new link." }} />
      )}
      <TextField label="Email" name="email" type="email" autoComplete="email" state={state} maxLength={254} />
      <div>
        <TextField label="Password" name="password" type="password" autoComplete="current-password" state={state} />
        <Link href="/forgot-password" className="mt-2 inline-block text-xs text-fg-muted underline-offset-4 hover:text-fg hover:underline">
          Forgot your password?
        </Link>
      </div>
      <FormMessage state={state} />
      <Submit className="w-full">Log in</Submit>
    </form>
  );
}

export function SignupForm() {
  const [state, action] = useActionState(signUp, initial);
  return (
    <form action={action} noValidate className="space-y-5">
      <TextField label="Your name" name="display_name" autoComplete="name" state={state} maxLength={80} />
      <TextField label="Email" name="email" type="email" autoComplete="email" state={state} maxLength={254} />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        state={state}
        hint="At least 10 characters. We check it against known data breaches without sending it anywhere."
      />
      <div>
        <label className="flex cursor-pointer items-start gap-3 text-sm text-fg-muted">
          <input type="checkbox" name="terms" className="mt-0.5 size-4 accent-[var(--volt)]" aria-invalid={Boolean(state.fields?.terms)} aria-describedby={state.fields?.terms ? "terms-e" : undefined} />
          <span>
            I agree to the{" "}
            <Link href="/legal/terms" className="text-volt-bright underline underline-offset-2">terms</Link> and{" "}
            <Link href="/legal/privacy" className="text-volt-bright underline underline-offset-2">privacy policy</Link>.
          </span>
        </label>
        {state.fields?.terms && <p id="terms-e" className="mt-1.5 text-xs font-medium text-danger">{state.fields.terms}</p>}
      </div>
      <FormMessage state={state} />
      <Submit className="w-full">Create account</Submit>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(requestPasswordReset, initial);
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} noValidate className="space-y-5">
      <TextField label="Email" name="email" type="email" autoComplete="email" state={state} maxLength={254} />
      <FormMessage state={state} />
      <Submit className="w-full">Send reset link</Submit>
    </form>
  );
}

export function ResetForm() {
  const [state, action] = useActionState(updatePassword, initial);
  return (
    <form action={action} noValidate className="space-y-5">
      <TextField label="New password" name="password" type="password" autoComplete="new-password" state={state} hint="At least 10 characters." />
      <TextField label="Confirm new password" name="confirm" type="password" autoComplete="new-password" state={state} />
      <FormMessage state={state} />
      <Submit className="w-full">Update password</Submit>
    </form>
  );
}

export function ResendForm() {
  const params = useSearchParams();
  const [state, action] = useActionState(resendVerification, initial);
  const email = params.get("email") ?? "";
  return (
    <div className="space-y-4">
      <p className="text-fg-muted">
        We sent a confirmation link to <strong className="text-fg">{email || "your email address"}</strong>. Open it on this
        device to activate your account. The link expires in 24 hours.
      </p>
      {state.message ? (
        <FormMessage state={state} />
      ) : (
        email && (
          <form action={action}>
            <input type="hidden" name="email" value={email} />
            <button type="submit" className="text-sm text-volt-bright underline underline-offset-4">
              Didn’t get it? Send it again
            </button>
          </form>
        )
      )}
    </div>
  );
}
