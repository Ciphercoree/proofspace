import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { cancelTeamInvite, leaveOrganization, removeTeammate } from "@/app/studio/actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { ORG_VERIFY_METHOD } from "@/lib/verification/labels";
import { LogoUpload, OrgForm, TeamInviteForm } from "@/components/studio/forms";
import { getSeatLimit, getTeam } from "@/lib/data/studio";
import { orgLogoUrl } from "@/lib/data/opportunities";
import { needOrg } from "@/lib/studio-ui";

export const metadata: Metadata = { title: "Organisation" };

export default function OrganizationPage() {
  return (
    <>
      <DashHeader title="Organisation" intro="Your public company profile and your team." />
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  const { user, org, isOwner } = await needOrg("/studio/organization");
  const [team, seats] = await Promise.all([getTeam(org.id), getSeatLimit(org)]);
  const used = team.filter((t) => t.role !== "invited").length;
  return (
    <div className="grid gap-6">
      {isOwner ? (
        <>
          <Panel title="Logo"><LogoUpload name={org.name} src={orgLogoUrl(org.logo_path)} /></Panel>
          <Panel title="Profile"><OrgForm org={org} /></Panel>
        </>
      ) : (
        <Panel title="Profile">
          <p className="text-sm text-fg-muted">Only owners can edit the organisation profile.</p>
        </Panel>
      )}

      <Panel title="Team">
        <p className="-mt-3 mb-4 text-xs text-fg-faint">{used}{seats ? ` of ${seats}` : ""} seats used. Recruiters can manage opportunities, the pipeline and talent search. Only owners can edit the profile and the team.</p>
        <ul className="divide-y divide-line">
          {team.map((t) => (
            <li key={t.user_id + t.role} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span>
                <span className="font-semibold">{t.display_name ?? `@${t.username}`}</span>
                <span className="ml-2 text-sm text-fg-faint">@{t.username}{t.user_id === user.id ? " · you" : ""}</span>
              </span>
              <span className="flex items-center gap-3">
                <span className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-fg-muted">{t.role === "invited" ? "Invited" : t.role}</span>
                {isOwner && t.role === "recruiter" && (
                  <form action={removeTeammate}>
                    <input type="hidden" name="user_id" value={t.user_id} />
                    <button type="submit" className="text-xs text-fg-faint hover:text-danger">Remove</button>
                  </form>
                )}
                {isOwner && t.role === "invited" && (
                  <form action={cancelTeamInvite}>
                    <input type="hidden" name="user_id" value={t.user_id} />
                    <button type="submit" className="text-xs text-fg-faint hover:text-danger">Cancel</button>
                  </form>
                )}
              </span>
            </li>
          ))}
        </ul>
        {isOwner ? (
          <div className="mt-6"><TeamInviteForm /></div>
        ) : (
          <form action={leaveOrganization} className="mt-6">
            <button type="submit" className="rounded-full border border-line-strong px-4 py-2 text-sm text-fg-muted hover:text-danger">Leave this organisation</button>
          </form>
        )}
      </Panel>

      <section id="verification" className="scroll-mt-28">
        <Panel title="Verification">
          {org.verified_at ? (
            <p className="text-sm text-fg-muted">
              PROOFSPACE confirmed {org.name}’s identity on {formatDate(org.verified_at)}
              {org.verification_method ? ` (${ORG_VERIFY_METHOD[org.verification_method]})` : ""}. Credentials you issue that name a skill count as Verified on people’s profiles.
            </p>
          ) : (
            <p className="text-sm text-fg-muted">
              Verification confirms who your organisation is. It’s free and can’t be bought. A person at PROOFSPACE checks it, for example against an official
              register or by confirming control of your website’s domain. Until then, credentials you issue still show under your name but don’t change anyone’s
              evidence level. <Link href="/contact?topic=verification" className="text-volt-bright underline-offset-4 hover:underline">Ask for verification</Link>
            </p>
          )}
        </Panel>
      </section>
    </div>
  );
}
