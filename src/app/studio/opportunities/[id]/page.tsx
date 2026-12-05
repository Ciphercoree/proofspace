import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { deleteDraft } from "@/app/studio/actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { Panel } from "@/components/dashboard/Panel";
import { OpportunityForm, StatusControls } from "@/components/studio/forms";
import { getSkillCatalog } from "@/lib/data/catalog";
import { getOrgOpportunities, getOrgOpportunity } from "@/lib/data/studio";
import { OPP_STATUS } from "@/lib/opportunities";
import { needOrg } from "@/lib/studio-ui";

export const metadata: Metadata = { title: "Edit opportunity" };

export default function EditOpportunity({ params }: PageProps<"/studio/opportunities/[id]">) {
  return (
    <>
      <Link href="/studio/opportunities" className="mb-8 inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Opportunities
      </Link>
      <Suspense fallback={<DashSkeleton />}>
        <Body params={params} />
      </Suspense>
    </>
  );
}

async function Body({ params }: { params: PageProps<"/studio/opportunities/[id]">["params"] }) {
  const { id } = await params;
  const { org } = await needOrg(`/studio/opportunities/${id}`);
  const [data, catalog, all] = await Promise.all([getOrgOpportunity(org.id, id), getSkillCatalog(), getOrgOpportunities(org.id)]);
  if (!data) notFound();
  const { opportunity: o, skills } = data;
  const total = all.find((x) => x.id === o.id)?.total ?? 0;
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-4xl font-bold tracking-tight">{o.title}</h1>
        <p className="mt-2 text-sm text-fg-muted">
          {OPP_STATUS[o.status]} · {total} {total === 1 ? "application" : "applications"} ·{" "}
          <Link href={`/studio/pipeline?opportunity=${o.id}`} className="text-volt-bright underline-offset-4 hover:underline">view in pipeline</Link>
          {o.status !== "draft" && (
            <>
              {" · "}
              <Link href={`/opportunities/${o.id}`} className="inline-flex items-center gap-1 text-volt-bright underline-offset-4 hover:underline">
                public listing <ExternalLink className="size-3" aria-hidden />
              </Link>
            </>
          )}
        </p>
      </header>
      <Panel title="Status">
        <StatusControls id={o.id} status={o.status} />
        {o.status === "draft" && total === 0 && (
          <details className="mt-5">
            <summary className="cursor-pointer text-sm text-danger">Delete this draft</summary>
            <form action={deleteDraft} className="mt-3">
              <input type="hidden" name="id" value={o.id} />
              <button type="submit" className="rounded-full border border-danger/50 px-4 py-2 text-sm text-danger hover:bg-danger/10">Yes, delete it permanently</button>
            </form>
          </details>
        )}
      </Panel>
      <Panel title="Details">
        <OpportunityForm catalog={catalog} opportunity={o} skills={skills} />
      </Panel>
    </div>
  );
}
