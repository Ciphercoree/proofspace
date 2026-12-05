"use client";

import Link from "next/link";
import { useActionState } from "react";
import { applyToOpportunity } from "@/app/opportunities/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { FormState } from "@/lib/validation/common";

export function ApplyForm({ opportunityId, orgName }: { opportunityId: string; orgName: string }) {
  const [state, action] = useActionState(applyToOpportunity, {} as FormState);
  if (state.ok) {
    return (
      <div className="grid gap-4">
        <FormMessage state={state} />
        <Link href="/dashboard/applications" className="text-sm text-volt-bright underline-offset-4 hover:underline">Go to your applications</Link>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="opportunity_id" value={opportunityId} />
      <TextField
        label="Note to the team"
        name="cover_note"
        state={state}
        optional
        textarea
        rows={5}
        maxLength={3000}
        hint="Why this opportunity, and which of your work is most relevant."
      />
      <div className="rounded-2xl border border-line bg-fg/[0.03] p-4 text-sm">
        <p className="font-semibold">What {orgName} will see</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-fg-muted">
          <li>Your name, username, headline, bio, location, website and GitHub username</li>
          <li>Your public skills, each with its evidence level and latest assessment summary</li>
          <li>Your published projects</li>
          <li>Your note, if you write one</li>
        </ul>
        <p className="mt-2 text-xs text-fg-faint">
          This is a copy taken when you apply, so the team sees exactly what you sent. Your email address isn’t shared.
        </p>
        <label className="mt-4 flex items-start gap-3">
          <input type="checkbox" name="consent" className="mt-1 size-4 accent-[var(--volt)]" aria-invalid={Boolean(state.fields?.consent)} />
          <span>I’m happy to share this with {orgName}.</span>
        </label>
      </div>
      <div><Submit>Send application</Submit></div>
      <FormMessage state={state} />
    </form>
  );
}
