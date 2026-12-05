import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookmarkX, Mail, X } from "lucide-react";
import { dismissInvite, unsaveOpportunity } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { AppStatusPill, OpportunityCard, formatDate } from "@/components/opportunities/bits";
import { requireMember } from "@/lib/auth/dal";
import { getMemberContext, getMyOpportunities, orgLogoUrl } from "@/lib/data/opportunities";
import { matchOpportunity } from "@/lib/matching/match";
import { APP_STATUS, CATEGORIES } from "@/lib/opportunities";

export const metadata: Metadata = { title: "Applications" };

export default function ApplicationsPage() {
  return (
    <>
      <DashHeader title="Applications" intro="Everything you’ve applied to, saved or been invited to, in one place.">
        <Link href="/opportunities" className="rounded-full bg-volt px-5 py-3 text-sm font-semibold text-volt-ink">Browse opportunities</Link>
      </DashHeader>
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  const { user } = await requireMember("/dashboard/applications");
  const [{ applications, saved, invites }, me] = await Promise.all([getMyOpportunities(user.id), getMemberContext()]);

  return (
    <div className="grid gap-6">
      {invites.length > 0 && (
        <Panel title="Invitations">
          <ul className="grid gap-3">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-start">
                <Mail className="mt-0.5 size-4 shrink-0 text-volt-bright" aria-hidden />
                <div className="min-w-0 flex-1 text-sm">
                  <p>
                    <span className="font-semibold">{i.opportunity.org.name}</span> invited you to apply to{" "}
                    <Link href={`/opportunities/${i.opportunity.id}`} className="font-semibold text-volt-bright underline-offset-4 hover:underline">{i.opportunity.title}</Link>
                  </p>
                  {i.message && <p className="mt-2 whitespace-pre-line text-fg-muted">{i.message}</p>}
                  <p className="mt-2 text-xs text-fg-faint">{formatDate(i.created_at)}{i.opportunity.status !== "open" ? " · no longer open" : ""}</p>
                </div>
                <form action={dismissInvite}>
                  <input type="hidden" name="id" value={i.id} />
                  <button type="submit" aria-label={`Dismiss invitation to ${i.opportunity.title}`} className="grid size-8 place-items-center rounded-lg text-fg-faint hover:text-fg">
                    <X className="size-4" aria-hidden />
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-fg-faint">Organisations can invite you because your profile is public. Make it private in Settings to stop invitations.</p>
        </Panel>
      )}

      <Panel title="Your applications">
        {applications.length ? (
          <ul className="divide-y divide-line">
            {applications.map((a) => (
              <li key={a.id}>
                <Link href={`/dashboard/applications/${a.id}`} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold hover:text-volt-bright">{a.opportunity.title}</span>
                    <span className="text-sm text-fg-muted">{a.opportunity.org.name} · {CATEGORIES[a.opportunity.category]} · applied {formatDate(a.created_at)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <span className="hidden text-xs text-fg-faint md:inline">{APP_STATUS[a.status].candidate}</span>
                    <AppStatusPill status={a.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">
            You haven’t applied to anything yet. <Link href="/opportunities" className="text-volt-bright underline-offset-4 hover:underline">Browse opportunities</Link>.
          </p>
        )}
      </Panel>

      <Panel title="Saved">
        {saved.length ? (
          <ul className="grid gap-5 md:grid-cols-2">
            {saved.map((o) => (
              <li key={o.id} className="relative">
                <OpportunityCard o={o} logo={orgLogoUrl(o.org.logo_path)} match={me.held.length ? matchOpportunity(o.skills, me.held) : null} />
                <form action={unsaveOpportunity} className="absolute bottom-4 right-4 z-10">
                  <input type="hidden" name="opportunity_id" value={o.id} />
                  <button type="submit" className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-bg/70 px-3 py-1.5 text-xs text-fg-muted hover:text-fg">
                    <BookmarkX className="size-3.5" aria-hidden /> Remove
                  </button>
                </form>
                {o.status !== "open" && <p className="mt-2 text-xs text-fg-faint">This opportunity has closed.</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">Save opportunities to come back to them later.</p>
        )}
      </Panel>
    </div>
  );
}
