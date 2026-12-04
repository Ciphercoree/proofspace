"use client";

import { useActionState } from "react";
import { changePassword, deleteAccount } from "@/app/dashboard/settings/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { FormState } from "@/lib/validation/common";

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, {} as FormState);
  return (
    <form action={action} noValidate className="space-y-5" key={state.ok ? "done" : "form"}>
      <TextField label="Current password" name="current" type="password" autoComplete="current-password" state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="New password" name="password" type="password" autoComplete="new-password" state={state} />
        <TextField label="Confirm new password" name="confirm" type="password" autoComplete="new-password" state={state} />
      </div>
      <FormMessage state={state} />
      <Submit>Change password</Submit>
    </form>
  );
}

export function DeleteAccountForm({ username }: { username: string }) {
  const [state, action] = useActionState(deleteAccount, {} as FormState);
  return (
    <form action={action} noValidate className="space-y-5">
      <TextField label={`Type your username (${username}) to confirm`} name="confirm" state={state} autoComplete="off" />
      <FormMessage state={state} />
      <button type="submit" className="rounded-full border border-danger/50 px-5 py-3 text-sm font-semibold text-danger hover:bg-danger/10">
        Delete my account permanently
      </button>
    </form>
  );
}
