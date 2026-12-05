import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { sendApplicantMessage, withdrawApplication } from "../actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { Panel } from "@/components/dashboard/Panel";
import { AppStatusPill, formatDate } from "@/components/opportunities/bits";
import { Thread } from "@/components/opportunities/Thread";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { requireMember } from "@/lib/auth/dal";
import { getMyApplication } from "@/lib/data/opportunities";
import { evidence } from "@/lib/evidence";
import { APP_STATUS, CLOSED_STATUSES, PIPELINE } from "@/lib/opportunities";

export const metadata: Metadata = { title: "Application" };

export default function ApplicationPage({ params }: PageProps<"/dashboard/applications/[id]">) {
  return (
    <>
      <Link href="/dashboard/applications" className="mb-8 inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Applications
      </Link>
      <Suspense fallback={<DashSkeleton />}>
        <Body params={params} />
      </Suspense>
    </>
  );
}

async function Body({ params }: { params: PageProps<"/dashboard/applications/[id]">["params"] }) {
  const { id } = await params;
  const { user } = await requireMember(`/dashboard/applications/${id}`);
  const data = await getMyApplication(user.id, id);
  if (!data) notFound();
  const { application: a, messages } = data;
  const s = a.snapshot;
  const finished = CLOSED_STATUSES.includes(a.status);
  const stageIndex = PIPELINE.indexOf(a.status);

  return (
    <div className="grid gap-6">
      <header>
        <p className="text-fg-muted">{a.opportunity.org.name}</p>
        <h1 className="mt-1 text-4xl font-bold tracking-tight">
          <Link href={`/opportunities/${a.opportunity.id}`} className="hover:text-volt-bright">{a.opportunity.title}</Link>
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-fg-muted">
          <AppStatusPill status={a.status} /> {APP_STATUS[a.status].candidate}
        </p>
      </header>

      {a.status !== "withdrawn" && a.status !== "rejected" && (
        <ol className="flex flex-wrap gap-2" aria-label="Where your application is">
          {PIPELINE.filter((p) => p !== "rejected").map((p, i) => (
            <li
              key={p}
              aria-current={p === a.status ? "step" : undefined}
              className={`rounded-full px-3 py-1.5 text-xs ${i < stageIndex ? "bg-volt/10 text-fg-muted" : p === a.status ? "bg-volt-fill text-volt-ink" : "border border-line text-fg-faint"}`}
            >
              {APP_STATUS[p].label}
            </li>
          ))}
        </ol>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Panel title="Messages">
          <Thread
            applicationId={a.id}
            action={sendApplicantMessage}
            emptyText="No messages yet. The team can reply here, and so can you."
            closed={a.status === "withdrawn" ? "You withdrew this application, so the thread is closed." : null}
            items={messages.map((m) => ({
              id: m.id,
              mine: m.sender_id === user.id,
              author: m.sender_id === user.id ? "You" : a.opportunity.org.name,
              body: m.body,
              at: formatDate(m.created_at),
            }))}
          />
        </Panel>

        <div className="grid content-start gap-6">
          <Panel title="What you shared">
            <p className="text-xs text-fg-faint">A copy taken on {formatDate(s.shared_at)}. Later profile changes aren’t reflected here.</p>
            {a.cover_note && <p className="mt-4 whitespace-pre-line rounded-xl bg-fg/[0.04] p-3 text-sm">{a.cover_note}</p>}
            <p className="mt-4 text-sm font-semibold">{s.skills.length} skills · {s.projects.length} published projects</p>
            <ul className="mt-3 grid gap-1.5">
              {s.skills.map((k) => (
                <li key={k.skill_id} className="flex items-center gap-2 text-sm">
                  <EvidenceDot level={k.evidence_level} /> {k.name}
                  <span className="text-xs text-fg-faint">{evidence[k.evidence_level].label}</span>
                </li>
              ))}
            </ul>
          </Panel>
          {!finished && (
            <Panel title="Withdraw">
              <p className="text-sm text-fg-muted">Withdrawing tells the team you’re no longer interested. It can’t be undone, and you won’t be able to apply to this listing again.</p>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-danger">Withdraw this application</summary>
                <form action={withdrawApplication} className="mt-3">
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" className="rounded-full border border-danger/50 px-4 py-2 text-sm text-danger hover:bg-danger/10">Yes, withdraw</button>
                </form>
              </details>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
