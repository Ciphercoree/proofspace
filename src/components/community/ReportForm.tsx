"use client";

import { useActionState } from "react";
import { Flag } from "lucide-react";
import { report } from "@/app/community/actions";
import { FormMessage, Submit } from "@/components/auth/FormBits";
import { REPORT_REASONS, REPORT_REASON_KEYS } from "@/lib/community";
import type { ReportTarget } from "@/lib/db/types";
import type { FormState } from "@/lib/validation/common";

/** A disclosure with a short report form. Reports go to PROOFSPACE moderators only. */
export function ReportForm({ targetType, targetId, label = "Report" }: { targetType: ReportTarget; targetId: string; label?: string }) {
  const [state, action] = useActionState(report, {} as FormState);
  return (
    <details className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs text-fg-faint hover:text-fg">
        <Flag className="size-3.5" aria-hidden /> {label}
      </summary>
      <div className="mt-3 w-full max-w-sm rounded-2xl border border-line bg-bg-raised p-4 text-left">
        {state.ok ? (
          <FormMessage state={state} />
        ) : (
          <form action={action} className="grid gap-3">
            <input type="hidden" name="target_type" value={targetType} />
            <input type="hidden" name="target_id" value={targetId} />
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">What’s wrong?</legend>
              <div className="grid gap-1.5">
                {REPORT_REASON_KEYS.map((r) => (
                  <label key={r} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="reason" value={r} required className="accent-[var(--volt)]" /> {REPORT_REASONS[r]}
                  </label>
                ))}
              </div>
              {state.fields?.reason && <p className="mt-1.5 text-xs text-danger">{state.fields.reason}</p>}
            </fieldset>
            <label className="text-sm">
              <span className="mb-1.5 block">Anything moderators should know? <span className="text-fg-faint">Optional</span></span>
              <textarea name="details" rows={3} maxLength={1000} className="field" />
            </label>
            <FormMessage state={state} />
            <Submit className="!py-2.5">Send report</Submit>
          </form>
        )}
      </div>
    </details>
  );
}
