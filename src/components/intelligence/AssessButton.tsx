"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Sparkles } from "lucide-react";
import { requestAssessment } from "@/app/dashboard/skills/[id]/actions";
import { FormMessage } from "@/components/auth/FormBits";
import type { FormState } from "@/lib/validation/common";

const STEPS = ["Reading your evidence…", "Checking it against each criterion…", "Writing up strengths and gaps…", "Almost there…"];

function Button({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 9000);
    return () => {
      clearInterval(t);
      setStep(0);
    };
  }, [pending]);
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button
        type="submit"
        disabled={pending || disabled}
        className="inline-flex items-center gap-2 rounded-full bg-volt-fill px-6 py-3.5 text-sm font-semibold text-volt-ink transition-shadow hover:shadow-[0_12px_36px_-10px_var(--volt)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
        {pending ? "Assessing…" : "Request AI assessment"}
      </button>
      {pending && <p role="status" className="text-sm text-fg-muted">{STEPS[step]} This usually takes under a minute.</p>}
    </div>
  );
}

export function AssessButton({ userSkillId, disabledReason }: { userSkillId: string; disabledReason: string | null }) {
  const [state, action] = useActionState(requestAssessment, {} as FormState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="user_skill_id" value={userSkillId} />
      <Button disabled={Boolean(disabledReason)} />
      {disabledReason && <p className="text-sm text-fg-muted">{disabledReason}</p>}
      <FormMessage state={state} />
    </form>
  );
}
