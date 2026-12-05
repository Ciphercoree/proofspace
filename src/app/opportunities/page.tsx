import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Compass, Search, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { OpportunityCard } from "@/components/opportunities/bits";
import { EmptyState } from "@/components/ui/EmptyState";
import { getSkillCatalog } from "@/lib/data/catalog";
import { getMemberContext, listOpportunities, orgLogoUrl, parseFilters, type ListingFilters } from "@/lib/data/opportunities";
import { matchOpportunity } from "@/lib/matching/match";
import { CATEGORIES, CATEGORY_KEYS, WORK_MODES, WORK_MODE_KEYS } from "@/lib/opportunities";
import { supabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Opportunities",
  description: "Internships, roles, freelance work, challenges and collaborations, matched to demonstrated skill.",
};

export default function OpportunitiesPage({ searchParams }: PageProps<"/opportunities">) {
  return (
    <>
      <PageHeader
        kicker="Opportunities"
        lines={["Work that fits", "what you can do."]}
        intro="Opportunities are published directly by the organisations offering them. We don’t scrape or republish listings from other sites."
      />
      <section className="mx-auto max-w-7xl px-5 pb-32 sm:px-8">
        {supabaseConfigured ? (
          <Suspense fallback={<ResultsSkeleton />}>
            <Results searchParams={searchParams} />
          </Suspense>
        ) : (
          <EmptyState
            icon={<Compass className="size-7" aria-hidden />}
            title="No opportunities listed yet."
            body="The marketplace isn’t connected to a database in this environment. Once it is, organisations publish opportunities from Employer Studio and they appear here."
            actions={[
              { href: "/studio", label: "Open Employer Studio", primary: true },
              { href: "/join", label: "Join as a candidate" },
            ]}
          />
        )}
      </section>
    </>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/opportunities">["searchParams"] }) {
  const filters = parseFilters(await searchParams);
  const [list, me, catalog] = await Promise.all([listOpportunities(filters), getMemberContext(), getSkillCatalog()]);
  const active = Boolean(filters.q || filters.category || filters.mode || filters.location || filters.skill);
  const showMatch = me.signedIn && me.held.length > 0;

  return (
    <>
      <Filters filters={filters} skills={catalog.skills.map((s) => ({ id: s.id, name: s.name }))} />
      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint" aria-live="polite">
          {list.length} open {list.length === 1 ? "opportunity" : "opportunities"}
          {active ? " match your filters" : ""}
        </p>
        {me.signedIn ? (
          <Link href="/dashboard/applications" className="text-sm text-volt-bright underline-offset-4 hover:underline">Your applications and saved</Link>
        ) : (
          <p className="text-sm text-fg-muted">
            <Link href="/login?next=/opportunities" className="text-volt-bright underline-offset-4 hover:underline">Sign in</Link> to see how your skills match.
          </p>
        )}
      </div>

      {list.length ? (
        <ul className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((o) => (
            <li key={o.id}>
              <OpportunityCard
                o={o}
                logo={orgLogoUrl(o.org.logo_path)}
                match={showMatch ? matchOpportunity(o.skills, me.held) : null}
                badge={me.applied[o.id] ? <span className="rounded-full bg-volt/15 px-2.5 py-1 text-[0.68rem] text-volt-bright">Applied</span> : null}
              />
            </li>
          ))}
        </ul>
      ) : active ? (
        <div className="mt-6 rounded-panel border border-dashed border-line-strong p-10 text-center">
          <p className="font-semibold">Nothing matches those filters.</p>
          <Link href="/opportunities" className="mt-3 inline-block text-sm text-volt-bright underline-offset-4 hover:underline">Clear filters</Link>
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState
            icon={<Compass className="size-7" aria-hidden />}
            title="No opportunities listed yet."
            body="Organisations publish opportunities from Employer Studio. When the first ones go live they’ll appear here, with explainable skill matching for members."
            actions={[
              { href: "/studio", label: "Publish an opportunity", primary: true },
              { href: "/join", label: "Join as a candidate" },
            ]}
          />
        </div>
      )}
    </>
  );
}

function Filters({ filters, skills }: { filters: ListingFilters; skills: { id: string; name: string }[] }) {
  const sel = "field !py-3 text-sm";
  return (
    <form method="get" action="/opportunities" role="search" className="glass edge grid gap-3 rounded-panel p-4 sm:p-5 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_auto]">
      <label className="relative">
        <span className="sr-only">Search opportunities</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-fg-faint" aria-hidden />
        <input type="search" name="q" defaultValue={filters.q} placeholder="Search titles and summaries" maxLength={80} className="field !py-3 pl-11 text-sm" />
      </label>
      <label>
        <span className="sr-only">Category</span>
        <select name="category" defaultValue={filters.category ?? ""} className={sel}>
          <option value="">All categories</option>
          {CATEGORY_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k]}</option>)}
        </select>
      </label>
      <label>
        <span className="sr-only">Work mode</span>
        <select name="mode" defaultValue={filters.mode ?? ""} className={sel}>
          <option value="">Remote, hybrid or on-site</option>
          {WORK_MODE_KEYS.map((k) => <option key={k} value={k}>{WORK_MODES[k]}</option>)}
        </select>
      </label>
      <label>
        <span className="sr-only">Location</span>
        <input name="location" defaultValue={filters.location} placeholder="Location" maxLength={60} className={sel} />
      </label>
      <label>
        <span className="sr-only">Skill</span>
        <select name="skill" defaultValue={filters.skill ?? ""} className={sel}>
          <option value="">Any skill</option>
          {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-full bg-volt px-5 py-3 text-sm font-semibold text-volt-ink">
        <SlidersHorizontal className="size-4" aria-hidden />
        Filter
      </button>
    </form>
  );
}

function ResultsSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-[4.5rem] animate-pulse rounded-panel bg-fg/[0.04]" />
      <div className="mt-14 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-60 animate-pulse rounded-panel bg-fg/[0.04]" />)}
      </div>
    </div>
  );
}
