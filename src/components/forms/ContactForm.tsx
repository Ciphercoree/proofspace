"use client";

import { useSearchParams } from "next/navigation";
import { contactSchema, TOPICS } from "@/lib/validation/inbound";
import { Field, Honeypot } from "./Field";
import { ErrorBanner, SubmitButton, SuccessPanel } from "./FormStatus";
import { useInboundSubmit } from "./useInboundSubmit";

export function ContactForm() {
  const params = useSearchParams();
  const initialTopic = TOPICS.some(([id]) => id === params.get("topic")) ? params.get("topic")! : "general";
  const { state, errors, submit, clearError } = useInboundSubmit(contactSchema);

  if (state.status === "success") {
    return <SuccessPanel title="Message received." body="Thank you. We read every message and will reply to the email address you gave us." />;
  }

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await submit({
      kind: "contact",
      name: f.get("name"),
      email: f.get("email"),
      topic: f.get("topic"),
      organization: f.get("organization") ?? "",
      message: f.get("message"),
      website: f.get("website") ?? "",
    });
  };

  return (
    <form noValidate onSubmit={onSubmit} onChange={(e) => clearError((e.target as unknown as HTMLInputElement).name)} className="relative space-y-6">
      <Honeypot />
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Name" name="name" error={errors.name}>
          {(p) => <input {...p} className="field" autoComplete="name" maxLength={80} />}
        </Field>
        <Field label="Email" name="email" error={errors.email}>
          {(p) => <input {...p} type="email" className="field" autoComplete="email" maxLength={254} />}
        </Field>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field label="Topic" name="topic" error={errors.topic}>
          {(p) => (
            <select {...p} className="field appearance-none" defaultValue={initialTopic}>
              {TOPICS.map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Organisation" name="organization" optional error={errors.organization}>
          {(p) => <input {...p} className="field" autoComplete="organization" maxLength={120} />}
        </Field>
      </div>
      <Field label="Message" name="message" error={errors.message} hint="At least 20 characters. Please don’t include passwords or other sensitive data.">
        {(p) => <textarea {...p} rows={6} className="field resize-y" maxLength={4000} />}
      </Field>
      <ErrorBanner state={state} />
      <SubmitButton state={state} label="Send message" />
    </form>
  );
}
