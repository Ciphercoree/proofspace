"use client";

import { Loader2, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useId, useRef, useState } from "react";
import {
  addTeamNote, createLogoTarget, createOrganization, inviteCandidate, inviteTeammate, removeLogo, saveOpportunity, setLogo,
  setOpportunityStatus, updateOrganization,
} from "@/app/studio/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import { OrgLogo } from "@/components/opportunities/bits";
import { SkillPicker } from "@/components/skills/SkillPicker";
import type { Catalog } from "@/lib/data/catalog";
import type { Opportunity, OpportunitySkill, Organization } from "@/lib/db/types";
import { CATEGORIES, CATEGORY_KEYS, WORK_MODES, WORK_MODE_KEYS } from "@/lib/opportunities";
import { createClient } from "@/lib/supabase/browser";
import type { FormState } from "@/lib/validation/common";
import { ORG_SIZES } from "@/lib/validation/studio";

export function Select({
  label, name, options, defaultValue, state, optional,
}: {
  label: string; name: string; options: { value: string; label: string }[]; defaultValue?: string | null; state?: FormState; optional?: boolean;
}) {
  const id = useId();
  const error = state?.fields?.[name];
  return (
    <div>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between text-sm font-semibold">
        {label}
        {optional && <span className="font-normal text-fg-faint">Optional</span>}
      </label>
      <select id={id} name={name} defaultValue={state?.values?.[name] ?? defaultValue ?? ""} className="field" aria-invalid={Boolean(error)}>
        {optional && <option value="">Not specified</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

/* ── Organisation ─────────────────────────────────────────────────────── */

export function OrgForm({ org }: { org?: Organization }) {
  const [state, action] = useActionState(org ? updateOrganization : createOrganization, {} as FormState);
  return (
    <form action={action} noValidate className="grid gap-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField label="Organisation name" name="name" state={state} defaultValue={org?.name} maxLength={80} />
        {org ? (
          <div>
            <p className="mb-2 text-sm font-semibold">Public address</p>
            <p className="field font-mono text-sm text-fg-muted">/orgs/{org.slug}</p>
          </div>
        ) : (
          <TextField label="Public address" name="slug" state={state} prefix="/orgs/" maxLength={50} hint="Lowercase letters, numbers and hyphens. This can’t be changed later." />
        )}
      </div>
      <TextField label="Tagline" name="tagline" state={state} defaultValue={org?.tagline} optional maxLength={140} />
      <TextField label="About" name="about" state={state} defaultValue={org?.about} optional textarea rows={5} maxLength={4000} />
      <div className="grid gap-6 sm:grid-cols-3">
        <TextField label="Website" name="website" state={state} defaultValue={org?.website} optional placeholder="https://" maxLength={300} />
        <TextField label="Location" name="location" state={state} defaultValue={org?.location} optional maxLength={80} />
        <Select label="Size" name="size" state={state} optional defaultValue={org?.size} options={ORG_SIZES.map((s) => ({ value: s, label: `${s} people` }))} />
      </div>
      <div><Submit>{org ? "Save changes" : "Create organisation"}</Submit></div>
      <FormMessage state={state} />
    </form>
  );
}

export function LogoUpload({ name, src }: { name: string; src: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const target = await createLogoTarget({ size: file.size, type: file.type });
      if ("error" in target) throw new Error(target.error);
      const { error: up } = await createClient().storage.from("org-logos").uploadToSignedUrl(target.path, target.token, file, { contentType: file.type });
      if (up) throw new Error("The upload failed. Please try again.");
      const res = await setLogo(target.path);
      if ("error" in res) throw new Error(res.error);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-5">
      <OrgLogo name={name} src={src} className="size-20" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-fg/60 disabled:opacity-60">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
          {src ? "Change logo" : "Upload logo"}
        </button>
        {src && (
          <form action={removeLogo}>
            <button type="submit" className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-fg-muted hover:text-danger">
              <Trash2 className="size-4" aria-hidden /> Remove
            </button>
          </form>
        )}
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Upload organisation logo" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      <p className="w-full text-xs text-fg-faint">PNG, JPEG or WebP, up to 1 MB. Shown publicly on your organisation page and listings.</p>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </div>
  );
}

export function TeamInviteForm() {
  const [state, action] = useActionState(inviteTeammate, {} as FormState);
  return (
    <form action={action} key={state.ok ? state.message : "f"} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
      <TextField label="Invite a teammate" name="username" state={state} prefix="@" maxLength={31} hint="They join as a recruiter once they accept." />
      <div className="sm:mb-6"><Submit>Invite</Submit></div>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
    </form>
  );
}

/* ── Opportunities ────────────────────────────────────────────────────── */

export function OpportunityForm({ catalog, opportunity, skills = [] }: { catalog: Catalog; opportunity?: Opportunity; skills?: OpportunitySkill[] }) {
  const [state, action] = useActionState(saveOpportunity, {} as FormState);
  const [required, setRequired] = useState(skills.filter((s) => s.importance === "required").map((s) => s.skill_id));
  const v = (k: keyof Opportunity) => {
    const val = opportunity?.[k];
    return typeof val === "string" ? val : "";
  };
  return (
    <form action={action} noValidate className="space-y-10">
      {opportunity && <input type="hidden" name="id" value={opportunity.id} />}
      <fieldset className="space-y-6">
        <legend className="mb-4 font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">The role</legend>
        <TextField label="Title" name="title" state={state} defaultValue={v("title")} maxLength={120} />
        <div className="grid gap-6 sm:grid-cols-2">
          <Select label="Category" name="category" state={state} defaultValue={v("category") || "internship"} options={CATEGORY_KEYS.map((k) => ({ value: k, label: CATEGORIES[k] }))} />
          <Select label="Work mode" name="work_mode" state={state} defaultValue={v("work_mode") || "remote"} options={WORK_MODE_KEYS.map((k) => ({ value: k, label: WORK_MODES[k] }))} />
        </div>
        <TextField label="Summary" name="summary" state={state} defaultValue={v("summary")} maxLength={280} hint="One or two sentences, shown on listing cards." />
        <TextField label="Description" name="description" state={state} defaultValue={v("description")} optional textarea rows={10} maxLength={10000} hint="What the work involves, who it suits, and how you’ll assess applications. Plain text." />
        <div className="grid gap-6 sm:grid-cols-3">
          <TextField label="Location" name="location" state={state} defaultValue={v("location")} optional maxLength={80} placeholder="e.g. Lagos, or anywhere" />
          <TextField label="Compensation" name="compensation" state={state} defaultValue={v("compensation")} optional maxLength={120} placeholder="e.g. Paid monthly stipend" />
          <TextField label="Deadline" name="deadline" type="date" state={state} defaultValue={v("deadline")} optional />
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Required skills</legend>
        <p className="text-sm text-fg-muted">Matching counts these double. Candidates see exactly which ones they have and how well evidenced each is.</p>
        <SkillPicker catalog={catalog} name="required" max={12} initial={required} onChange={setRequired} />
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Nice to have</legend>
        <SkillPicker catalog={catalog} name="nice" max={12} initial={skills.filter((s) => s.importance === "nice").map((s) => s.skill_id)} exclude={required} />
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <Submit>{opportunity ? "Save changes" : "Save as draft"}</Submit>
        {!opportunity && <p className="text-sm text-fg-faint">Drafts are only visible to your team. Publish when it’s ready.</p>}
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function StatusControls({ id, status }: { id: string; status: Opportunity["status"] }) {
  const [state, action] = useActionState(setOpportunityStatus, {} as FormState);
  const next: { to: Opportunity["status"]; label: string; primary?: boolean }[] =
    status === "draft"
      ? [{ to: "open", label: "Publish", primary: true }]
      : status === "open"
        ? [{ to: "closed", label: "Close to new applications" }, { to: "draft", label: "Unpublish to draft" }]
        : [{ to: "open", label: "Reopen", primary: true }, { to: "draft", label: "Move to draft" }];
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {next.map((n) => (
          <form key={n.to} action={action}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value={n.to} />
            <button
              type="submit"
              className={n.primary ? "rounded-full bg-volt-fill px-5 py-2.5 text-sm font-semibold text-volt-ink" : "rounded-full border border-line-strong px-4 py-2.5 text-sm hover:border-fg/60"}
            >
              {n.label}
            </button>
          </form>
        ))}
      </div>
      <FormMessage state={state} />
    </div>
  );
}

/* ── Pipeline and talent ──────────────────────────────────────────────── */

export function NoteForm({ applicationId, count }: { applicationId: string; count: number }) {
  const [state, action] = useActionState(addTeamNote, {} as FormState);
  return (
    <form action={action} key={state.ok ? `ok-${count}` : "f"} className="grid gap-3">
      <input type="hidden" name="application_id" value={applicationId} />
      <TextField label="Add a note" name="body" state={state} textarea rows={3} maxLength={2000} hint="Only your team sees notes." />
      <div><Submit>Add note</Submit></div>
      {!state.ok && <FormMessage state={state} />}
    </form>
  );
}

export function InviteCandidateForm({ userId, opportunities }: { userId: string; opportunities: { id: string; title: string }[] }) {
  const [state, action] = useActionState(inviteCandidate, {} as FormState);
  if (!opportunities.length) return <p className="text-xs text-fg-faint">Publish an opportunity to invite people to apply.</p>;
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="user_id" value={userId} />
      <label className="grid gap-1.5 text-sm">
        <span className="font-semibold">Opportunity</span>
        <select name="opportunity_id" className="field !py-2.5 text-sm" defaultValue={opportunities[0]?.id}>
          {opportunities.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
        </select>
      </label>
      <TextField label="Message" name="message" state={state} optional textarea rows={2} maxLength={1000} />
      <div><Submit className="!px-4 !py-2.5">Send invitation</Submit></div>
      <FormMessage state={state} />
    </form>
  );
}
