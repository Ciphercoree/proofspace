import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { acceptTeamInvite, declineTeamInvite } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { AppStatusPill, formatDate } from "@/components/opportunities/bits";
import { OrgForm } from "@/components/studio/forms";
import { getOrgOpportunities, getPipeline, getStudio, getSeatLimit, getTeam } from "@/lib/data/studio";
import { PLAN_LIMITS } from "@/lib/opportunities";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Overview" };

export default function StudioHome() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Body />
    </Suspense>
  );
}

async function Body() {
  const { user, member } = await getStudio("/studio");
  if (!member) return <SetUp userId={user.id} />;
  const org = member.org;
  const [opps, pipeline, team, seatLimit] = await Promise.all([getOrgOpportunities(org.id), getPipeline(org.id), getTeam(org.id), getSeatLimit(org)]);
  const plan = PLAN_LIMITS[org.plan];
  const open = opps.filter((o) => o.status === "open").length;
  const seats = team.filter((t) => t.role !== "invited").length;
  const toReview = pipeline.filter((a) => a.status === "submitted").length;

  return (
    <>
      <DashHeader title={org.name} intro={<>Employer Studio · <Link href={`/orgs/${org.slug}`} className="text-volt-bright underline-offset-4 hover:underline">public page</Link></>}>
        <Link href="/studio/opportunities/new" className="rounded-full bg-volt px-5 py-3 text-sm font-semibold text-volt-ink">New opportunity</Link>
      </DashHeader>

      <div className="grid gap-6 xl:grid-cols-3">
        <Stat label="Open opportunities" value={open} of={plan.openOpportunities} />
        <Stat label="New applications to review" value={toReview} />
        <Stat label="Team seats used" value={seats} of={seatLimit} />

        <Panel title="Recent applications" action={pipeline.length ? { href: "/studio/pipeline", label: "Open pipeline" } : undefined} className="xl:col-span-2">
          {pipeline.length ? (
            <ul className="divide-y divide-line">
              {pipeline.slice(0, 6).map((a) => (
                <li key={a.id}>
                  <Link href={`/studio/applications/${a.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3.5 hover:text-volt-bright">
                    <span className="min-w-0">
                      <span className="font-semibold">{a.applicant.display_name ?? `@${a.applicant.username}`}</span>
                      <span className="ml-2 text-sm text-fg-muted">for {a.opportunity.title} · {formatDate(a.created_at)}</span>
                    </span>
                    <AppStatusPill status={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-muted">
              No applications yet. {opps.length ? "Publish an opportunity, or invite people from Find talent." : "Start by creating your first opportunity."}
            </p>
          )}
        </Panel>

        <Panel title="Your plan">
          <p className="font-semibold">{plan.label}</p>
          <ul className="mt-3 grid gap-2 text-sm text-fg-muted">
            <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ev-verified" aria-hidden />Up to {plan.openOpportunities ?? "unlimited"} open opportunities at once</li>
            <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ev-verified" aria-hidden />Up to {plan.seats ?? "unlimited"} team seats</li>
            <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ev-verified" aria-hidden />Talent search, saved candidates, invitations and the pipeline</li>
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-fg-faint">
            Early access is free. The paid Studio plan isn’t on sale yet, and you won’t be charged or moved onto it without agreeing first.
          </p>
          <Link href="/pricing" className="mt-4 inline-flex items-center gap-1.5 text-sm text-volt-bright underline-offset-4 hover:underline">
            See planned pricing <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </Panel>
      </div>
    </>
  );
}

function Stat({ label, value, of }: { label: string; value: number; of?: number | null }) {
  return (
    <section className="glass edge rounded-panel p-6">
      <p className="text-sm text-fg-muted">{label}</p>
      <p className="mt-2 font-display text-4xl font-bold">
        {value}
        {of ? <span className="text-xl text-fg-faint"> / {of}</span> : null}
      </p>
    </section>
  );
}

async function SetUp({ userId }: { userId: string }) {
  const db = await createClient();
  const { data } = await db.from("org_invites").select("org_id, created_at, org:organizations!inner(name, slug)").eq("user_id", userId);
  const invites = (data ?? []) as unknown as { org_id: string; created_at: string; org: { name: string; slug: string } }[];
  return (
    <>
      <DashHeader
        title="Employer Studio"
        intro="Publish opportunities, find people by what they’ve demonstrated, and run your hiring pipeline. Start by creating your organisation, or accept an invitation to join one."
      />
      <div className="grid gap-6">
        {invites.length > 0 && (
          <Panel title="Invitations to join a team">
            <ul className="grid gap-3">
              {invites.map((i) => (
                <li key={i.org_id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4">
                  <p className="text-sm">
                    <Link href={`/orgs/${i.org.slug}`} className="font-semibold hover:text-volt-bright">{i.org.name}</Link> invited you to join as a recruiter.
                  </p>
                  <div className="flex gap-2">
                    <form action={acceptTeamInvite}>
                      <input type="hidden" name="org_id" value={i.org_id} />
                      <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-volt px-4 py-2 text-sm font-semibold text-volt-ink"><Check className="size-4" aria-hidden />Join</button>
                    </form>
                    <form action={declineTeamInvite}>
                      <input type="hidden" name="org_id" value={i.org_id} />
                      <button type="submit" className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-4 py-2 text-sm"><X className="size-4" aria-hidden />Decline</button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-fg-faint">You can belong to one organisation at a time. You can’t apply to opportunities from your own organisation.</p>
          </Panel>
        )}
        <Panel title="Create your organisation">
          <OrgForm />
          <p className="mt-6 text-xs leading-relaxed text-fg-faint">
            New organisations start on free early access: up to 3 open opportunities and 5 team seats. A “Verified organisation” mark only appears once PROOFSPACE has confirmed who you are; you can’t add it yourself.
          </p>
        </Panel>
      </div>
    </>
  );
}
