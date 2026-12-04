"use client";

import { useActionState, useState } from "react";
import { addSkills } from "@/app/dashboard/skills/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { Catalog } from "@/lib/data/catalog";
import type { FormState } from "@/lib/validation/common";
import { SkillPicker } from "./SkillPicker";

export function AddSkills({ catalog, owned }: { catalog: Catalog; owned: string[] }) {
  const [state, action] = useActionState(addSkills, {} as FormState);
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setRound((r) => r + 1); // reset the picker after a successful add
  }
  return (
    <form action={action} className="space-y-6">
      <SkillPicker key={round} catalog={catalog} max={30} exclude={owned} />
      <TextField label="Can’t find it? Add a custom skill" name="custom" state={state} optional maxLength={60} placeholder="e.g. Arduino" />
      <FormMessage state={state} />
      <Submit>Add selected skills</Submit>
    </form>
  );
}
