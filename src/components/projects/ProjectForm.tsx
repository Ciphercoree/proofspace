"use client";

import { useActionState } from "react";
import { createProject, updateProject } from "@/app/dashboard/projects/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import { SkillPicker } from "@/components/skills/SkillPicker";
import type { Catalog } from "@/lib/data/catalog";
import type { Project } from "@/lib/db/types";
import type { FormState } from "@/lib/validation/common";

export function ProjectForm({ catalog, project, skillIds = [] }: { catalog: Catalog; project?: Project; skillIds?: string[] }) {
  const [state, action] = useActionState(project ? updateProject : createProject, {} as FormState);
  const v = (k: keyof Project) => {
    const val = project?.[k];
    return Array.isArray(val) ? val.join(", ") : typeof val === "string" ? val : "";
  };

  return (
    <form action={action} noValidate className="space-y-10">
      {project && <input type="hidden" name="id" value={project.id} />}

      <fieldset className="space-y-6">
        <legend className="mb-4 font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">The basics</legend>
        <TextField label="Title" name="title" state={state} defaultValue={v("title")} maxLength={120} />
        <TextField label="One-line summary" name="summary" state={state} defaultValue={v("summary")} maxLength={280} optional hint="Shown on cards. What is it, and who is it for?" />
        <TextField
          label="Description"
          name="description"
          state={state}
          defaultValue={v("description")}
          textarea
          rows={8}
          optional
          maxLength={20000}
          hint="The problem, your approach, the decisions you made and what you’d do differently. Plain text; blank lines start new paragraphs."
        />
        <TextField label="Your role" name="my_role" state={state} defaultValue={v("my_role")} maxLength={120} optional hint="e.g. Sole developer, or Designer in a team of 3" />
      </fieldset>

      <fieldset className="space-y-6">
        <legend className="mb-4 font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Proof</legend>
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField label="Repository" name="repo_url" type="url" state={state} defaultValue={v("repo_url")} optional placeholder="https://github.com/…" />
          <TextField label="Live demo" name="demo_url" type="url" state={state} defaultValue={v("demo_url")} optional placeholder="https://…" />
        </div>
        <TextField label="Video walkthrough" name="video_url" type="url" state={state} defaultValue={v("video_url")} optional placeholder="https://…" />
        <TextField label="Technologies" name="technologies" state={state} defaultValue={v("technologies")} optional hint="Comma-separated, e.g. React, Supabase, Figma" />
        <div className="grid gap-6 sm:grid-cols-2">
          <TextField label="Started" name="started_on" type="month" state={state} defaultValue={project?.started_on?.slice(0, 7) ?? ""} optional />
          <TextField label="Finished" name="completed_on" type="month" state={state} defaultValue={project?.completed_on?.slice(0, 7) ?? ""} optional hint="Leave empty if it’s ongoing." />
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Skills this project demonstrates</legend>
        <p className="mb-5 text-sm text-fg-muted">Linked skills are added to your skill list if they aren’t there already. Linking doesn’t change a skill’s evidence level; only assessments, human reviews and credentials do.</p>
        <SkillPicker catalog={catalog} max={12} initial={skillIds} />
        {state.fields?.skills && <p className="mt-2 text-xs text-danger">{state.fields.skills}</p>}
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Feedback</legend>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="allow_comments" defaultChecked={state.values ? state.values.allow_comments === "on" : project?.allow_comments ?? true} className="mt-1 size-4 accent-[var(--volt)]" />
          <span>
            <span className="block font-semibold">Allow comments on the public page</span>
            <span className="block text-fg-muted">Signed-in members can comment. You can delete any comment on your work, and block or report people.</span>
          </span>
        </label>
      </fieldset>

      <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-2xl border border-line bg-bg/90 p-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">{state.message ? <FormMessage state={state} /> : <span className="px-2 text-sm text-fg-faint">{project ? "Changes are saved when you press Save." : "You can add images and documents after creating it."}</span>}</div>
        <Submit>{project ? "Save changes" : "Create project"}</Submit>
      </div>
    </form>
  );
}
