"use client";

import { useActionState } from "react";
import { X } from "lucide-react";
import { inviteCollaborator, removeCollaborator } from "@/app/dashboard/projects/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { Collaborator } from "@/lib/db/types";
import type { FormState } from "@/lib/validation/common";

export function Collaborators({ projectId, collaborators }: { projectId: string; collaborators: Collaborator[] }) {
  const [state, action] = useActionState(inviteCollaborator, {} as FormState);
  return (
    <div>
      {collaborators.length > 0 && (
        <ul className="mb-6 divide-y divide-line rounded-2xl border border-line">
          {collaborators.map((c) => (
            <li key={c.user_id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <strong>{c.display_name ?? c.username}</strong> <span className="text-fg-faint">@{c.username}</span>
                {c.role && <span className="text-fg-muted"> · {c.role}</span>}
              </span>
              <span className={`rounded-full px-2 py-0.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] ${c.status === "accepted" ? "bg-ev-verified/15 text-ev-verified" : "bg-fg/[0.07] text-fg-muted"}`}>
                {c.status}
              </span>
              <form action={removeCollaborator}>
                <input type="hidden" name="project_id" value={projectId} />
                <input type="hidden" name="user_id" value={c.user_id} />
                <button type="submit" aria-label={`Remove ${c.username}`} className="grid size-8 place-items-center rounded-lg text-fg-faint hover:bg-danger/10 hover:text-danger">
                  <X className="size-4" aria-hidden />
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <form action={action} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start" key={state.ok ? state.message : "form"}>
        <input type="hidden" name="project_id" value={projectId} />
        <TextField label="Username" name="username" state={state} prefix="@" maxLength={30} />
        <TextField label="Their role" name="role" state={state} optional maxLength={80} />
        <Submit className="sm:mt-7">Invite</Submit>
      </form>
      <div className="mt-4"><FormMessage state={state} /></div>
      <p className="mt-3 text-xs text-fg-faint">Collaborators appear on the public project page only after they accept.</p>
    </div>
  );
}
