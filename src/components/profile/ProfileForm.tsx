"use client";

import { useActionState } from "react";
import { updateProfile } from "@/app/dashboard/profile/actions";
import { FormMessage, Submit, TextField } from "@/components/auth/FormBits";
import type { Profile } from "@/lib/db/types";
import type { FormState } from "@/lib/validation/common";
import { ACCOUNT_TYPES } from "@/lib/validation/profile";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action] = useActionState(updateProfile, {} as FormState);
  const val = (k: string, fallback: string | null) => state.values?.[k] ?? fallback ?? "";
  return (
    <form action={action} noValidate className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField label="Display name" name="display_name" state={state} defaultValue={profile.display_name} maxLength={80} />
        <TextField label="Username" name="username" state={state} defaultValue={profile.username} prefix="@" maxLength={30} hint="Changing it changes your public profile address." />
      </div>
      <TextField label="Headline" name="headline" state={state} defaultValue={profile.headline} maxLength={120} optional />
      <TextField label="Bio" name="bio" state={state} defaultValue={profile.bio} textarea rows={5} maxLength={2000} optional hint="What you do, what you’re learning and what you’re looking for." />
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField label="Location" name="location" state={state} defaultValue={profile.location} maxLength={80} optional />
        <div>
          <label htmlFor="pf-type" className="mb-2 block text-sm font-semibold">I am a…</label>
          <select id="pf-type" name="account_type" defaultValue={val("account_type", profile.account_type)} className="field">
            {ACCOUNT_TYPES.map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField label="Website" name="website" type="url" state={state} defaultValue={profile.website} optional placeholder="https://…" />
        <TextField label="GitHub username" name="github_username" state={state} defaultValue={profile.github_username} prefix="@" optional hint="Shown as a link. Ownership verification comes later." />
      </div>

      <fieldset className="rounded-2xl border border-line p-5">
        <legend className="px-2 text-sm font-semibold">Visibility</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ["private", "Private", "Only you can see your profile and projects."],
            ["public", "Public", "Your profile, public skills and published projects can be seen by anyone."],
          ].map(([v, t, d]) => (
            <label key={v} className="flex cursor-pointer gap-3 rounded-xl border border-line-strong p-4 has-[:checked]:border-volt has-[:checked]:bg-volt/[0.07]">
              <input type="radio" name="visibility" value={v} defaultChecked={val("visibility", profile.visibility) === v} className="mt-1 accent-[var(--volt)]" />
              <span>
                <span className="block font-semibold">{t}</span>
                <span className="text-sm text-fg-muted">{d}</span>
              </span>
            </label>
          ))}
        </div>
        <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" name="open_to_work" defaultChecked={profile.open_to_work} className="size-4 accent-[var(--volt)]" />
          Show that I’m open to opportunities
        </label>
      </fieldset>

      <FormMessage state={state} />
      <Submit>Save profile</Submit>
    </form>
  );
}
