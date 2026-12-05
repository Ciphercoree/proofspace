import type { Metadata } from "next";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { DeleteAccountForm, PasswordForm } from "@/components/profile/SettingsForms";
import { requireMember } from "@/lib/auth/dal";
import { getBlocked, getNotificationSettings } from "@/lib/data/social";
import { CATEGORY_LABEL, DEFAULT_SETTINGS, type EmailCategory } from "@/lib/notify/categories";
import { emailEnabled } from "@/lib/notify/dispatch";
import { saveEmailSettings, unblockMember } from "./preferences";
import { PendingButton } from "@/components/ui/PendingButton";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <DashHeader title="Settings" />
      <Suspense fallback={<DashSkeleton />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const { user, profile } = await requireMember("/dashboard/settings");
  const [settings, blocked] = await Promise.all([getNotificationSettings(user.id), getBlocked()]);
  const prefs = settings ?? { ...DEFAULT_SETTINGS };
  const sending = emailEnabled();
  return (
    <div className="space-y-6">
      <Panel title="Account">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-fg-faint">Email</dt>
            <dd className="mt-1 font-semibold">{user.email}</dd>
          </div>
          <div>
            <dt className="text-fg-faint">Member since</dt>
            <dd className="mt-1 font-semibold">{new Date(profile.created_at).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}</dd>
          </div>
        </dl>
      </Panel>
      <Panel title="Password">
        <PasswordForm />
      </Panel>
      <section id="notifications" className="scroll-mt-28">
        <Panel title="Email notifications">
          <p className="text-sm text-fg-muted">
            Everything always appears under <a href="/dashboard/notifications" className="text-volt-bright underline-offset-4 hover:underline">Notifications</a>. Choose what is also emailed to {user.email}.
          </p>
          {!sending && (
            <p className="mt-3 rounded-xl border border-line px-4 py-3 text-xs text-fg-faint">
              Email delivery isn’t switched on for this site yet, so nothing is being emailed. Your choices are saved for when it is.
            </p>
          )}
          <form action={saveEmailSettings} className="mt-5 grid gap-3">
            <label className="flex items-start gap-3 rounded-xl border border-line p-4">
              <input type="checkbox" name="email_enabled" defaultChecked={prefs.email_enabled} className="mt-1 size-4 accent-[var(--volt)]" />
              <span>
                <span className="block text-sm font-semibold">Send me emails</span>
                <span className="block text-xs text-fg-muted">Turn this off to stop every PROOFSPACE notification email. Account emails, like password resets, still arrive.</span>
              </span>
            </label>
            {(Object.keys(CATEGORY_LABEL) as EmailCategory[]).map((c) => (
              <label key={c} className="flex items-start gap-3 rounded-xl px-4 py-2">
                <input type="checkbox" name={`email_${c}`} defaultChecked={prefs[`email_${c}`]} className="mt-1 size-4 accent-[var(--volt)]" />
                <span>
                  <span className="block text-sm font-semibold">{CATEGORY_LABEL[c].label}</span>
                  <span className="block text-xs text-fg-muted">{CATEGORY_LABEL[c].hint}</span>
                </span>
              </label>
            ))}
            <div>
              <PendingButton pendingLabel="Saving…" className="mt-2 rounded-full bg-volt px-5 py-3 text-sm font-semibold text-volt-ink">Save email settings</PendingButton>
            </div>
          </form>
        </Panel>
      </section>
      <Panel title="Blocked members">
        <p className="text-sm text-fg-muted">
          Blocked members can’t follow you, comment on or react to your projects, and you won’t get notifications from them. They aren’t told.
        </p>
        {blocked.length ? (
          <ul className="mt-5 divide-y divide-line">
            {blocked.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="font-semibold">{b.display_name ?? b.username ?? "Member"}</span>
                  {b.username && <span className="ml-2 text-fg-faint">@{b.username}</span>}
                </span>
                <form action={unblockMember}>
                  <input type="hidden" name="user_id" value={b.id} />
                  <PendingButton className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold hover:border-fg/60">Unblock</PendingButton>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-fg-faint">You haven’t blocked anyone. You can block someone from their profile.</p>
        )}
      </Panel>
      <Panel title="Your data">
        <p className="text-sm text-fg-muted">Download everything we store about you, as a JSON file: profile, skills, projects, collaborations, follows, comments, reports, verification records, notifications and your plan.</p>
        <a href="/dashboard/settings/export" className="mt-5 inline-flex items-center gap-2 rounded-full border border-line-strong px-5 py-3 text-sm font-semibold hover:border-fg/60">
          <Download className="size-4" aria-hidden /> Export my data
        </a>
      </Panel>
      <section className="rounded-panel border border-danger/30 p-6">
        <h2 className="text-lg font-bold">Delete account</h2>
        <p className="mb-6 mt-2 text-sm text-fg-muted">This permanently deletes your account, profile, skills, projects and uploaded files. It can’t be undone.</p>
        <DeleteAccountForm username={profile.username ?? ""} />
      </section>
    </div>
  );
}
