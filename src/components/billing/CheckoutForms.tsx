"use client";

import { useActionState } from "react";
import { FormMessage, Submit } from "@/components/auth/FormBits";
import { startProCheckout, startStudioCheckout } from "@/lib/billing/actions";
import type { FormState } from "@/lib/validation/common";

function IntervalChoice({ monthly, yearly, unit = "" }: { monthly: number; yearly: number; unit?: string }) {
  return (
    <fieldset className="grid gap-2 sm:grid-cols-2">
      <legend className="sr-only">Billing period</legend>
      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line p-4 has-[:checked]:border-volt">
        <input type="radio" name="interval" value="month" defaultChecked className="accent-[var(--volt)]" />
        <span><span className="block font-semibold">Monthly</span><span className="text-sm text-fg-muted">${monthly}{unit} a month</span></span>
      </label>
      <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line p-4 has-[:checked]:border-volt">
        <input type="radio" name="interval" value="year" className="accent-[var(--volt)]" />
        <span><span className="block font-semibold">Yearly</span><span className="text-sm text-fg-muted">${yearly}{unit} a month, billed yearly</span></span>
      </label>
    </fieldset>
  );
}

export function ProCheckoutForm({ monthly, yearly }: { monthly: number; yearly: number }) {
  const [state, action] = useActionState(startProCheckout, {} as FormState);
  return (
    <form action={action} className="grid gap-4">
      <IntervalChoice monthly={monthly} yearly={yearly} />
      <FormMessage state={state} />
      <div><Submit>Continue to secure checkout</Submit></div>
      <p className="text-xs text-fg-faint">Payment is handled by Stripe. PROOFSPACE never sees your card details. Cancel any time from the billing portal.</p>
    </form>
  );
}

export function StudioCheckoutForm({ monthly, yearly, minSeats }: { monthly: number; yearly: number; minSeats: number }) {
  const [state, action] = useActionState(startStudioCheckout, {} as FormState);
  return (
    <form action={action} className="grid gap-4">
      <IntervalChoice monthly={monthly} yearly={yearly} unit=" per seat" />
      <label className="max-w-48 text-sm">
        <span className="mb-1.5 block font-semibold">Seats</span>
        <input type="number" name="seats" min={Math.max(1, minSeats)} max={50} defaultValue={Math.max(1, minSeats)} className="field" aria-invalid={Boolean(state.fields?.seats)} />
        {state.fields?.seats && <span className="mt-1 block text-xs text-danger">{state.fields.seats}</span>}
      </label>
      <FormMessage state={state} />
      <div><Submit>Continue to secure checkout</Submit></div>
      <p className="text-xs text-fg-faint">Payment is handled by Stripe. You can change seats or cancel from the billing portal.</p>
    </form>
  );
}
