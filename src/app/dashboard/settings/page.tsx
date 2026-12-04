import type { Metadata } from "next";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { DeleteAccountForm, PasswordForm } from "@/components/profile/SettingsForms";
import { requireMember } from "@/lib/auth/dal";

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
      <Panel title="Your data">
        <p className="text-sm text-fg-muted">Download everything we store about you: profile, skills, projects and collaborations, as a JSON file.</p>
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
