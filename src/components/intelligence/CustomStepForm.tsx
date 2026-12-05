"use client";

import { useActionState } from "react";
import { addCustomMilestone } from "@/app/dashboard/roadmap/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { FormState } from "@/lib/validation/common";

export function CustomStepForm({ roadmapId }: { roadmapId: string }) {
  const [state, action] = useActionState(addCustomMilestone, {} as FormState);
  return (
    <form action={action} key={state.ok ? state.message : "f"} className="grid gap-4">
      <input type="hidden" name="roadmap_id" value={roadmapId} />
      <TextField label="Step" name="title" state={state} maxLength={160} placeholder="e.g. Finish the accessibility course" />
      <TextField label="Details" name="detail" state={state} optional textarea rows={2} maxLength={1000} />
      <div><Submit>Add step</Submit></div>
      <FormMessage state={state} />
    </form>
  );
}
