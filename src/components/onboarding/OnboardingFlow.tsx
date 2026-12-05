"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, Loader2, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { checkUsername, completeOnboarding } from "@/app/onboarding/actions";
import { FormMessage, Submit } from "@/components/auth/FormBits";
import { SkillPicker } from "@/components/skills/SkillPicker";
import type { Catalog } from "@/lib/data/catalog";
import type { FormState } from "@/lib/validation/common";
import { ACCOUNT_TYPES, username as usernameSchema } from "@/lib/validation/profile";

const STEPS = ["You", "Identity", "Skills"] as const;

export function OnboardingFlow({ catalog, defaultName }: { catalog: Catalog; defaultName: string }) {
  const reduce = useReducedMotion();
  const [state, action] = useActionState(completeOnboarding, {} as FormState);
  const [step, setStep] = useState(0);
  const [type, setType] = useState("");
  const [name, setName] = useState(defaultName);
  const [handle, setHandle] = useState("");
  const [check, setCheck] = useState<{ ok: boolean; message: string } | null>(null);
  const [checking, startCheck] = useTransition();
  const [localError, setLocalError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Jump back to the step that has a server-side error.
  const errorStep = state.fields?.account_type ? 0 : state.fields?.username || state.fields?.display_name ? 1 : null;
  const [seenState, setSeenState] = useState(state);
  if (seenState !== state) {
    setSeenState(state);
    if (errorStep !== null) setStep(errorStep);
  }

  useEffect(() => headingRef.current?.focus(), [step]);

  // Debounced username availability check
  useEffect(() => {
    if (!handle) return;
    const local = usernameSchema.safeParse(handle);
    if (!local.success) return;
    const t = setTimeout(() => startCheck(async () => setCheck(await checkUsername(handle))), 450);
    return () => clearTimeout(t);
  }, [handle]);

  const localHandle = handle ? usernameSchema.safeParse(handle) : null;
  const handleMsg = localHandle && !localHandle.success ? { ok: false, message: localHandle.error.issues[0].message } : check;

  const next = () => {
    setLocalError(null);
    if (step === 0 && !type) return setLocalError("Choose the option that fits you best.");
    if (step === 1) {
      if (!name.trim()) return setLocalError("Tell us what to call you.");
      if (!localHandle?.success) return setLocalError(handleMsg?.message ?? "Choose a username.");
      if (check && !check.ok) return setLocalError(check.message);
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  return (
    <div>
      <ol className="mb-12 grid grid-cols-3 gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined}>
            <div className="h-1 overflow-hidden rounded-full bg-fg/10">
              <motion.div className="h-full bg-volt-fill" initial={false} animate={{ width: i < step ? "100%" : i === step ? "50%" : "0%" }} transition={{ duration: 0.5 }} />
            </div>
            <p className={`mt-2 font-mono text-[0.68rem] uppercase tracking-[0.14em] ${i <= step ? "text-fg" : "text-fg-faint"}`}>
              {i + 1}. {s}
            </p>
          </li>
        ))}
      </ol>

      <form action={action} noValidate>
        <input type="hidden" name="account_type" value={type} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reduce ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -24 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
            {step === 0 && (
              <fieldset>
                <legend className="sr-only">Which describes you best?</legend>
                <h1 ref={headingRef} tabIndex={-1} className="text-4xl font-bold tracking-tight outline-none sm:text-5xl">Which describes you best?</h1>
                <p className="mt-3 text-fg-muted">This tailors your dashboard. You can change it later.</p>
                <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
                  {ACCOUNT_TYPES.map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={type === id}
                      onClick={() => {
                        setType(id);
                        setLocalError(null);
                      }}
                      className={`flex items-center justify-between rounded-2xl border px-5 py-4 text-left transition-all ${
                        type === id ? "border-volt bg-volt/10" : "border-line-strong hover:border-fg/40"
                      }`}
                    >
                      {label}
                      {type === id && <Check className="size-4 text-volt-bright" aria-hidden />}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Steps 2 and 3 stay mounted (just hidden) so their values submit with the form. */}
        <div hidden={step !== 1}>
          <h1 ref={step === 1 ? headingRef : undefined} tabIndex={-1} className="text-4xl font-bold tracking-tight outline-none sm:text-5xl">Your identity</h1>
          <p className="mt-3 text-fg-muted">How people will find and recognise you.</p>
          <div className="mt-8 space-y-6">
            <div>
              <label htmlFor="ob-name" className="mb-2 block text-sm font-semibold">Display name</label>
              <input id="ob-name" name="display_name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
            </div>
            <div>
              <label htmlFor="ob-handle" className="mb-2 block text-sm font-semibold">Username</label>
              <div className="field flex items-center gap-0.5 !py-0 focus-within:border-volt-bright">
                <span className="font-mono text-sm text-fg-faint">proofspace/u/</span>
                <input
                  id="ob-handle"
                  name="username"
                  value={handle}
                  onChange={(e) => {
                    setHandle(e.target.value.toLowerCase().replace(/\s/g, ""));
                    setCheck(null);
                  }}
                  maxLength={30}
                  autoComplete="username"
                  aria-describedby="ob-handle-msg"
                  aria-invalid={Boolean(handleMsg && !handleMsg.ok) || Boolean(state.fields?.username)}
                  className="min-w-0 flex-1 bg-transparent py-3.5 outline-none"
                />
                <span className="grid size-5 place-items-center">
                  {checking ? <Loader2 className="size-4 animate-spin text-fg-faint" aria-hidden /> : handleMsg?.ok ? <Check className="size-4 text-ev-verified" aria-hidden /> : handleMsg ? <X className="size-4 text-danger" aria-hidden /> : null}
                </span>
              </div>
              <p id="ob-handle-msg" aria-live="polite" className={`mt-1.5 text-xs ${state.fields?.username || (handleMsg && !handleMsg.ok) ? "text-danger" : "text-fg-faint"}`}>
                {state.fields?.username ?? (checking ? "Checking…" : handleMsg?.message ?? "3–30 characters: lowercase letters, numbers, hyphens, underscores.")}
              </p>
            </div>
            <div>
              <label htmlFor="ob-headline" className="mb-2 flex justify-between text-sm font-semibold">
                Headline <span className="font-normal text-fg-faint">Optional</span>
              </label>
              <input id="ob-headline" name="headline" className="field" maxLength={120} placeholder="e.g. Self-taught frontend developer building accessible tools" />
            </div>
          </div>
        </div>

        <div hidden={step !== 2}>
          <h1 ref={step === 2 ? headingRef : undefined} tabIndex={-1} className="text-4xl font-bold tracking-tight outline-none sm:text-5xl">Your skills</h1>
          <p className="mt-3 text-fg-muted">
            Pick a few to start. They begin as <strong className="text-fg">self-reported</strong>. You’ll attach proof to them later.
          </p>
          <div className="mt-8">
            <SkillPicker catalog={catalog} max={15} />
          </div>
        </div>

        <div className="mt-10 space-y-4">
          {localError && <FormMessage state={{ message: localError }} />}
          <FormMessage state={state} />
          <div className="flex items-center justify-between gap-3">
            {step > 0 ? (
              <button type="button" onClick={() => setStep((s) => s - 1)} className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm text-fg-muted hover:text-fg">
                <ArrowLeft className="size-4" aria-hidden /> Back
              </button>
            ) : (
              <span />
            )}
            {step < STEPS.length - 1 ? (
              <button type="button" onClick={next} className="inline-flex items-center gap-2 rounded-full bg-volt-fill px-6 py-3.5 text-sm font-semibold text-volt-ink">
                Continue <ArrowRight className="size-4" aria-hidden />
              </button>
            ) : (
              <Submit>Finish and open my dashboard</Submit>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
