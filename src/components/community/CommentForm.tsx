"use client";

import { useActionState } from "react";
import { addComment } from "@/app/community/actions";
import { FormMessage, Submit } from "@/components/auth/FormBits";
import type { FormState } from "@/lib/validation/common";

export function CommentForm({ projectId }: { projectId: string }) {
  const [state, action] = useActionState(addComment, {} as FormState);
  return (
    <form action={action} className="grid gap-3" key={state.ok ? state.message : "form"}>
      <input type="hidden" name="project_id" value={projectId} />
      <label htmlFor="comment-body" className="text-sm font-semibold">Add a comment</label>
      <textarea id="comment-body" name="body" rows={3} maxLength={2000} required className="field" aria-invalid={Boolean(state.fields?.body)} placeholder="Specific, constructive feedback is most useful." />
      {state.fields?.body && <p className="text-xs text-danger">{state.fields.body}</p>}
      <FormMessage state={state} />
      <div><Submit className="!py-2.5">Post comment</Submit></div>
    </form>
  );
}
