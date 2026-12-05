"use client";

import { useActionState } from "react";
import { offerCredential } from "@/app/studio/credentials/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import { Select } from "@/components/studio/forms";
import type { FormState } from "@/lib/validation/common";

export function CredentialForm({ skills }: { skills: { id: string; name: string }[] }) {
  const [state, action] = useActionState(offerCredential, {} as FormState);
  return (
    <form action={action} className="grid gap-5" key={state.ok ? state.message : "form"}>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Member’s username" name="username" state={state} prefix="@" maxLength={31} />
        <TextField label="Title" name="title" state={state} maxLength={160} placeholder="Completed the Acme backend apprenticeship" />
      </div>
      <TextField
        label="What it confirms"
        name="summary"
        state={state}
        optional
        textarea
        maxLength={2000}
        hint="Say exactly what your organisation checked, and how. This is shown on the record."
      />
      <div className="grid gap-5 sm:grid-cols-3">
        <Select label="Skill" name="skill_id" state={state} optional options={skills.map((s) => ({ value: s.id, label: s.name }))} />
        <TextField label="Evidence link" name="evidence_ref" state={state} optional type="url" maxLength={300} placeholder="https://" />
        <TextField label="Expires" name="expires_on" state={state} optional type="date" />
      </div>
      <FormMessage state={state} />
      <div>
        <Submit>Offer credential</Submit>
      </div>
    </form>
  );
}
