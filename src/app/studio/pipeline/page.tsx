import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { getOrgOpportunities, getPipeline, type PipelineCard } from "@/lib/data/studio";
import { APP_STATUS, PIPELINE } from "@/lib/opportunities";
import { needOrg } from "@/lib/studio-ui";

export const metadata: Metadata = { title: "Pipeline" };

export default function PipelinePage({ searchParams }: PageProps<"/studio/pipeline">) {
  return (
    <>
      <DashHeader title="Pipeline" intro="Every application, by stage. Open one to see what the candidate shared, move it along, and message them." />
      <Suspense fallback={<DashSkeleton />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/studio/pipeline">["searchParams"] }) {
  const { org } = await needOrg("/studio/pipeline");
  const sp = await searchParams;
  const opps = await getOrgOpportunities(org.id);
  const raw = typeof sp.opportunity === "string" ? sp.opportunity : "";
  const selected = opps.some((o) => o.id === raw) ? raw : null;
  const cards = await getPipeline(org.id, selected);
  const withdrawn = cards.filter((c) => c.status === "withdrawn");

  return (
    <>
      <form method="get" className="mb-6 flex flex-wrap items-center gap-3">
        <label htmlFor="opp" className="text-sm text-fg-muted">Opportunity</label>
        <select id="opp" name="opportunity" defaultValue={selected ?? ""} className="field !w-auto !py-2.5 text-sm">
          <option value="">All opportunities</option>
          {opps.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
        </select>
        <button type="submit" className="rounded-full border border-line-strong px-4 py-2 text-sm hover:border-fg/60">Show</button>
      </form>

      {cards.length === 0 ? (
        <p className="rounded-panel border border-dashed border-line-strong p-8 text-center text-sm text-fg-muted">
          No applications {selected ? "for this opportunity " : ""}yet.
        </p>
      ) : (
        <div className="-mx-5 overflow-x-auto px-5 pb-4 sm:mx-0 sm:px-0">
          <ol className="grid auto-cols-[16rem] grid-flow-col gap-4">
            {PIPELINE.map((stage) => {
              const list = cards.filter((c) => c.status === stage);
              return (
                <li key={stage} className="rounded-panel bg-fg/[0.03] p-3">
                  <h2 className="flex items-center justify-between px-1 pb-3 text-sm font-semibold">
                    {APP_STATUS[stage].label}
                    <span className="font-mono text-xs text-fg-faint">{list.length}</span>
                  </h2>
                  <ul className="grid gap-2">
                    {list.map((c) => <Card key={c.id} c={c} showOpp={!selected} />)}
                  </ul>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {withdrawn.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-fg-muted">Withdrawn by the candidate ({withdrawn.length})</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {withdrawn.map((c) => <Card key={c.id} c={c} showOpp={!selected} />)}
          </ul>
        </section>
      )}
    </>
  );
}

function Card({ c, showOpp }: { c: PipelineCard; showOpp: boolean }) {
  return (
    <li>
      <Link href={`/studio/applications/${c.id}`} className="glass edge block rounded-2xl p-3.5 text-sm transition-colors hover:border-volt/50">
        <p className="font-semibold">{c.applicant.display_name ?? `@${c.applicant.username}`}</p>
        {c.applicant.headline && <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{c.applicant.headline}</p>}
        {showOpp && <p className="mt-2 truncate text-xs text-fg-faint">{c.opportunity.title}</p>}
        <p className="mt-2 text-xs text-fg-faint">{c.applicant.skills} skills · {c.applicant.projects} projects · {formatDate(c.created_at)}</p>
      </Link>
    </li>
  );
}
