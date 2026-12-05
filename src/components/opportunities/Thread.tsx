"use client";

import { useActionState } from "react";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { FormState } from "@/lib/validation/common";

export type ThreadItem = { id: string; mine: boolean; author: string; body: string; at: string };

/** A message thread plus composer. The action decides who is allowed to post; this only renders. */
export function Thread({
  applicationId,
  items,
  action,
  closed,
  emptyText,
}: {
  applicationId: string;
  items: ThreadItem[];
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  closed?: string | null;
  emptyText: string;
}) {
  const [state, send] = useActionState(action, {} as FormState);
  return (
    <div>
      {items.length ? (
        <ol className="grid gap-3">
          {items.map((m) => (
            <li key={m.id} className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${m.mine ? "ml-auto bg-volt/15" : "bg-fg/[0.05]"}`}>
              <p className="mb-1 text-xs text-fg-faint">{m.author} · {m.at}</p>
              <p className="whitespace-pre-line">{m.body}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-fg-muted">{emptyText}</p>
      )}
      {closed ? (
        <p className="mt-5 text-sm text-fg-faint">{closed}</p>
      ) : (
        <form action={send} key={state.ok ? `${items.length}` : "f"} className="mt-5 grid gap-3">
          <input type="hidden" name="application_id" value={applicationId} />
          <TextField label="Message" name="body" state={state} textarea rows={3} maxLength={2000} />
          <div><Submit>Send message</Submit></div>
          {!state.ok && <FormMessage state={state} />}
        </form>
      )}
    </div>
  );
}
