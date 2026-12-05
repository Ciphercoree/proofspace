"use client";

import { useActionState, useState } from "react";
import { Check } from "lucide-react";
import { startRoadmap } from "@/app/dashboard/roadmap/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { FormState } from "@/lib/validation/common";

export type RoleOption = {
  id: number;
  title: string;
  summary: string;
  readiness: number;
  skills: { skill_id: string; name: string; importance: "core" | "supporting"; held: boolean }[];
};

export function RoleChooser({ roles, current, cta = "Create my roadmap" }: { roles: RoleOption[]; current?: number; cta?: string }) {
  const [state, action] = useActionState(startRoadmap, {} as FormState);
  const [picked, setPicked] = useState<number | null>(current ?? null);
  return (
    <form action={action} className="space-y-6">
      <fieldset>
        <legend className="mb-3 text-sm font-medium">Target role</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {roles.map((r) => (
            <label key={r.id} className={`relative flex cursor-pointer flex-col rounded-2xl border p-4 transition-colors ${picked === r.id ? "border-volt bg-volt/[0.06]" : "border-line hover:border-line-strong"}`}>
              <input type="radio" name="role_id" value={r.id} checked={picked === r.id} onChange={() => setPicked(r.id)} className="sr-only" />
              <span className="flex items-start justify-between gap-3">
                <span className="font-semibold">{r.title}</span>
                <span className="font-mono text-xs text-fg-faint" title="How far your current skills and evidence cover this role">{r.readiness}% ready</span>
              </span>
              <span className="mt-1 text-sm text-fg-muted">{r.summary}</span>
              <span className="mt-3 flex flex-wrap gap-1.5">
                {r.skills.filter((s) => s.importance === "core").map((s) => (
                  <span key={s.skill_id} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.7rem] ${s.held ? "bg-ev-verified/12 text-ev-verified" : "bg-fg/[0.06] text-fg-muted"}`}>
                    {s.held && <Check className="size-3" aria-label="on your profile" />} {s.name}
                  </span>
                ))}
              </span>
            </label>
          ))}
        </div>
        {state.fields?.role_id && <p className="mt-2 text-xs font-medium text-danger">{state.fields.role_id}</p>}
      </fieldset>
      <TextField label="Your goal, in your own words" name="goal" state={state} optional textarea rows={2} maxLength={280} placeholder="e.g. Land a junior frontend role by next summer" />
      <Submit>{cta}</Submit>
      <FormMessage state={state} />
    </form>
  );
}
