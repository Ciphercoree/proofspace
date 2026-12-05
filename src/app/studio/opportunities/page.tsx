import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { getOrgOpportunities } from "@/lib/data/studio";
import { CATEGORIES, OPP_STATUS, PLAN_LIMITS } from "@/lib/opportunities";
import { needOrg } from "@/lib/studio-ui";

export const metadata: Metadata = { title: "Opportunities" };

export default function StudioOpportunities() {
  return (
    <>
      <DashHeader title="Opportunities" intro="Drafts are private to your team. Published opportunities appear on the marketplace and your organisation page.">
        <Link href="/studio/opportunities/new" className="rounded-full bg-volt px-5 py-3 text-sm font-semibold text-volt-ink">New opportunity</Link>
      </DashHeader>
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

const TONE = { draft: "bg-fg/[0.07] text-fg-muted", open: "bg-ev-verified/15 text-ev-verified", closed: "bg-fg/[0.07] text-fg-faint" } as const;

async function Body() {
  const { org } = await needOrg("/studio/opportunities");
  const opps = await getOrgOpportunities(org.id);
  const limit = PLAN_LIMITS[org.plan].openOpportunities;
  const open = opps.filter((o) => o.status === "open").length;
  return (
    <Panel title={`${opps.length} ${opps.length === 1 ? "opportunity" : "opportunities"}`}>
      {limit !== null && <p className="-mt-3 mb-4 text-xs text-fg-faint">{open} of {limit} open slots used on {PLAN_LIMITS[org.plan].label.toLowerCase()}.</p>}
      {opps.length ? (
        <ul className="divide-y divide-line">
          {opps.map((o) => (
            <li key={o.id}>
              <Link href={`/studio/opportunities/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 hover:text-volt-bright">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{o.title}</span>
                  <span className="text-sm text-fg-muted">{CATEGORIES[o.category]} · updated {formatDate(o.updated_at)}</span>
                </span>
                <span className="text-sm text-fg-muted">{o.total} {o.total === 1 ? "application" : "applications"}{o.counts.submitted ? ` · ${o.counts.submitted} new` : ""}</span>
                <span className={`rounded-full px-2.5 py-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] ${TONE[o.status]}`}>{OPP_STATUS[o.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">No opportunities yet. <Link href="/studio/opportunities/new" className="text-volt-bright underline-offset-4 hover:underline">Create the first one</Link>.</p>
      )}
    </Panel>
  );
}
