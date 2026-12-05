import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Bookmark, BookmarkCheck, ExternalLink } from "lucide-react";
import { toggleSaved } from "@/app/opportunities/actions";
import { ApplyForm } from "@/components/opportunities/ApplyForm";
import { AppStatusPill, MatchExplain, OppMeta, OrgLogo, OrgVerified, formatDate } from "@/components/opportunities/bits";
import type { OpportunitySkill } from "@/lib/db/types";
import { getMemberContext, getOpportunity, orgLogoUrl } from "@/lib/data/opportunities";
import { matchOpportunity } from "@/lib/matching/match";
import { APP_STATUS, CATEGORIES, isPastDeadline } from "@/lib/opportunities";

export async function generateMetadata({ params }: PageProps<"/opportunities/[id]">): Promise<Metadata> {
  const data = await getOpportunity((await params).id);
  if (!data) return { title: "Opportunity not found", robots: { index: false } };
  return {
    title: `${data.opportunity.title} · ${data.org.name}`,
    description: data.opportunity.summary,
    robots: data.opportunity.status === "open" ? undefined : { index: false },
  };
}

export default function OpportunityPage({ params }: PageProps<"/opportunities/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[70svh] max-w-7xl animate-pulse px-5 pt-40" aria-hidden />}>
      <OpportunityPageBody params={params} />
    </Suspense>
  );
}

async function OpportunityPageBody({ params }: { params: PageProps<"/opportunities/[id]">["params"] }) {
  const data = await getOpportunity((await params).id);
  if (!data) notFound();
  const { opportunity: o, org, skills } = data;
  const required = skills.filter((s) => s.importance === "required");
  const nice = skills.filter((s) => s.importance === "nice");

  return (
    <article className="mx-auto max-w-7xl px-5 pb-32 pt-32 sm:px-8 sm:pt-40">
      <Link href="/opportunities" className="inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> All opportunities
      </Link>

      <header className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-start">
        <OrgLogo name={org.name} src={orgLogoUrl(org.logo_path)} className="size-16" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-fg-muted">
            <Link href={`/orgs/${org.slug}`} className="font-semibold text-fg hover:text-volt-bright">{org.name}</Link>
            <OrgVerified org={org} />
          </p>
          <h1 className="mt-2 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">{o.title}</h1>
          <p className="mt-3 font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">
            {CATEGORIES[o.category]}
            {o.published_at ? ` · Posted ${formatDate(o.published_at)}` : ""}
          </p>
          <div className="mt-4"><OppMeta o={o} /></div>
        </div>
      </header>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_24rem]">
        <div className="min-w-0">
          <p className="text-xl leading-relaxed">{o.summary}</p>
          {o.description && <div className="mt-8 whitespace-pre-line leading-relaxed text-fg-muted">{o.description}</div>}

          {skills.length > 0 && (
            <section className="mt-12">
              <h2 className="text-lg font-bold tracking-tight">Skills</h2>
              {required.length > 0 && <SkillList title="Required" items={required.map((s) => s.name)} />}
              {nice.length > 0 && <SkillList title="Nice to have" items={nice.map((s) => s.name)} />}
            </section>
          )}

          {org.website && (
            <a href={org.website} target="_blank" rel="noopener noreferrer nofollow" className="mt-10 inline-flex items-center gap-2 text-sm text-volt-bright underline-offset-4 hover:underline">
              {org.name} website <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </div>

        <aside className="grid content-start gap-5 lg:sticky lg:top-28 lg:self-start">
          <Suspense fallback={<div className="h-64 animate-pulse rounded-panel bg-fg/[0.04]" aria-hidden />}>
            <MemberPanel id={o.id} status={o.status} deadline={o.deadline} orgId={org.id} orgName={org.name} skills={skills} />
          </Suspense>
        </aside>
      </div>
    </article>
  );
}

function SkillList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-4">
      <p className="text-sm text-fg-faint">{title}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((n) => <li key={n} className="rounded-full border border-line-strong px-3 py-1.5 text-sm">{n}</li>)}
      </ul>
    </div>
  );
}

async function MemberPanel({
  id, status, deadline, orgId, orgName, skills,
}: {
  id: string; status: string; deadline: string | null; orgId: string; orgName: string;
  skills: OpportunitySkill[];
}) {
  const me = await getMemberContext();
  const closed = status !== "open" || isPastDeadline(deadline);
  const applied = me.applied[id];
  const saved = me.saved.includes(id);

  return (
    <>
      {me.signedIn && skills.length > 0 && (
        <section className="glass edge rounded-panel p-6">
          <h2 className="mb-4 text-lg font-bold tracking-tight">Your match</h2>
          <MatchExplain match={matchOpportunity(skills, me.held)} />
        </section>
      )}

      <section className="glass edge rounded-panel p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight">Apply</h2>
          {me.signedIn && me.onboarded && !closed && (
            <form action={toggleSaved}>
              <input type="hidden" name="opportunity_id" value={id} />
              <input type="hidden" name="saved" value={saved ? "1" : "0"} />
              <button type="submit" aria-pressed={saved} className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3 py-1.5 text-xs text-fg-muted hover:text-fg">
                {saved ? <BookmarkCheck className="size-3.5 text-volt-bright" aria-hidden /> : <Bookmark className="size-3.5" aria-hidden />}
                {saved ? "Saved" : "Save"}
              </button>
            </form>
          )}
        </div>

        {applied ? (
          <div className="grid gap-3 text-sm">
            <p className="flex items-center gap-2">You applied. <AppStatusPill status={applied.status} /></p>
            <p className="text-fg-muted">{APP_STATUS[applied.status].candidate}</p>
            <Link href={`/dashboard/applications/${applied.id}`} className="text-volt-bright underline-offset-4 hover:underline">View application and messages</Link>
          </div>
        ) : closed ? (
          <p className="text-sm text-fg-muted">{status === "closed" ? "This opportunity is closed to new applications." : "The deadline for this opportunity has passed."}</p>
        ) : !me.signedIn ? (
          <div className="grid gap-3 text-sm">
            <p className="text-fg-muted">Applications are sent with your proof-of-work profile.</p>
            <Link href={`/login?next=/opportunities/${id}`} className="inline-flex justify-center rounded-full bg-volt px-6 py-3 font-semibold text-volt-ink">Sign in to apply</Link>
            <Link href="/signup" className="text-center text-volt-bright underline-offset-4 hover:underline">Create an account</Link>
          </div>
        ) : !me.onboarded ? (
          <p className="text-sm text-fg-muted">
            <Link href="/onboarding" className="text-volt-bright underline-offset-4 hover:underline">Finish setting up your profile</Link> before applying.
          </p>
        ) : me.orgId === orgId ? (
          <p className="text-sm text-fg-muted">
            This is your organisation’s listing. <Link href={`/studio/opportunities/${id}`} className="text-volt-bright underline-offset-4 hover:underline">Manage it in Studio</Link>.
          </p>
        ) : (
          <ApplyForm opportunityId={id} orgName={orgName} />
        )}
      </section>
    </>
  );
}
