"use client";

import { useActionState, useState } from "react";
import { FileText, FolderGit2, Link2 } from "lucide-react";
import { addEvidence } from "@/app/dashboard/skills/[id]/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { FormState } from "@/lib/validation/common";

const TABS = [
  { id: "project", label: "A project", icon: FolderGit2 },
  { id: "link", label: "A link", icon: Link2 },
  { id: "note", label: "A note", icon: FileText },
] as const;

export function EvidenceForm({ userSkillId, projects }: { userSkillId: string; projects: { id: string; title: string; status: string }[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(projects.length ? "project" : "link");
  const [state, action] = useActionState(addEvidence, {} as FormState);
  return (
    <div>
      <div role="tablist" aria-label="Type of evidence" className="mb-5 inline-flex rounded-full border border-line p-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm transition-colors ${tab === id ? "bg-fg/[0.09] text-fg" : "text-fg-muted hover:text-fg"}`}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
      <form action={action} key={`${tab}-${state.ok ? state.message : ""}`} className="grid gap-4">
        <input type="hidden" name="kind" value={tab} />
        <input type="hidden" name="user_skill_id" value={userSkillId} />
        {tab === "project" &&
          (projects.length ? (
            <div>
              <label htmlFor="ev-project" className="mb-2 block text-sm font-medium">Project</label>
              <select id="ev-project" name="project_id" className="field" required>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}{p.status === "draft" ? " (draft)" : ""}</option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-fg-faint">Your own projects and ones you collaborated on. Its write-up becomes evidence for this skill.</p>
            </div>
          ) : (
            <p className="text-sm text-fg-muted">No other projects to attach. Projects that already list this skill count automatically.</p>
          ))}
        {tab === "link" && (
          <>
            <TextField label="Title" name="title" state={state} maxLength={120} placeholder="e.g. Conference talk on state management" />
            <TextField label="Link" name="url" state={state} type="url" placeholder="https://" hint="Assessments can’t open links yet, so add a project or note that explains it too." />
          </>
        )}
        {tab === "note" && (
          <>
            <TextField label="Title" name="title" state={state} maxLength={120} placeholder="e.g. Migrating our checkout to TypeScript" />
            <TextField label="What did you do, and how?" name="note" state={state} textarea rows={5} maxLength={2000} hint="Be specific: the problem, your decisions, and the result." />
          </>
        )}
        {(tab !== "project" || projects.length > 0) && (
          <div><Submit>Add evidence</Submit></div>
        )}
        <FormMessage state={state} />
      </form>
    </div>
  );
}
