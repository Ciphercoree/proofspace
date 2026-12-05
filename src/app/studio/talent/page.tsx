import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bookmark, BookmarkCheck, Search } from "lucide-react";
import { toggleSavedCandidate } from "@/app/studio/actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { SkillPicker } from "@/components/skills/SkillPicker";
import { InviteCandidateForm } from "@/components/studio/forms";
import { Avatar } from "@/components/ui/Avatar";
import { getSkillCatalog } from "@/lib/data/catalog";
import { getOrgOpportunities, searchTalent } from "@/lib/data/studio";
import { EVIDENCE_LEVELS, evidence, type EvidenceLevel } from "@/lib/evidence";
import { avatarUrl } from "@/lib/supabase/env";
import { needOrg } from "@/lib/studio-ui";

export const metadata: Metadata = { title: "Find talent" };

export default function TalentPage({ searchParams }: PageProps<"/studio/talent">) {
  return (
    <>
      <DashHeader
        title="Find talent"
        intro="Search public profiles by the skills people have demonstrated. Every result shows exactly why it’s there."
      />
      <Suspense fallback={<DashSkeleton />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/studio/talent">["searchParams"] }) {
  const { org } = await needOrg("/studio/talent");
  const sp = await searchParams;
  const catalog = await getSkillCatalog();
  const names = new Map(catalog.skills.map((s) => [s.id, s.name]));
  const raw = Array.isArray(sp.skill) ? sp.skill : sp.skill ? [sp.skill] : [];
  const skillIds = [...new Set(raw)].filter((id) => names.has(id)).slice(0, 8);
  const min: EvidenceLevel = EVIDENCE_LEVELS.includes(sp.min as EvidenceLevel) ? (sp.min as EvidenceLevel) : "self";
  const openOnly = sp.open === "1";
  const query = skillIds.map((id) => ({ skill_id: id, name: names.get(id)! }));
  const [results, opps] = await Promise.all([
    searchTalent(org.id, query, min, openOnly),
    getOrgOpportunities(org.id),
  ]);
  const openOpps = opps.filter((o) => o.status === "open").map((o) => ({ id: o.id, title: o.title }));

  return (
    <div className="grid gap-6">
      <Panel title="Search">
        <form method="get" className="grid gap-6">
          <SkillPicker catalog={catalog} name="skill" max={8} initial={skillIds} />
          <div className="flex flex-wrap items-end gap-5">
            <label className="grid gap-1.5 text-sm">
              <span className="font-semibold">Minimum evidence</span>
              <select name="min" defaultValue={min} className="field !w-auto !py-2.5 text-sm">
                {EVIDENCE_LEVELS.map((l) => <option key={l} value={l}>{l === "self" ? "Any, including self-reported" : `${evidence[l].label} or higher`}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 pb-3 text-sm">
              <input type="checkbox" name="open" value="1" defaultChecked={openOnly} className="size-4 accent-[var(--volt)]" />
              Only people open to work
            </label>
            <button type="submit" className="mb-1 inline-flex items-center gap-2 rounded-full bg-volt-fill px-5 py-3 text-sm font-semibold text-volt-ink">
              <Search className="size-4" aria-hidden /> Search
            </button>
          </div>
        </form>
        <details className="mt-6 text-sm">
          <summary className="cursor-pointer text-fg-muted">How results are ranked</summary>
          <p className="mt-3 leading-relaxed text-fg-muted">
            First by how many of your skills a person shows at or above your minimum evidence level. Then by the evidence behind them:
            self-reported counts 1, AI-assessed 2, human-reviewed 3, verified 4. Then by how many of their published projects use those skills.
            Remaining ties are alphabetical by username. Only public profiles and public skills are searched. Nothing else about a person,
            such as their name, age, gender, location, photo or education, is used.
          </p>
        </details>
      </Panel>

      {query.length === 0 ? (
        <p className="rounded-panel border border-dashed border-line-strong p-8 text-center text-sm text-fg-muted">Pick one or more skills to search.</p>
      ) : results.length === 0 ? (
        <p className="rounded-panel border border-dashed border-line-strong p-8 text-center text-sm text-fg-muted">
          No public profiles show {query.length === 1 ? "that skill" : "those skills"} at that level yet.
        </p>
      ) : (
        <ol className="grid gap-4">
          {results.map((r, i) => (
            <li key={r.user_id} className="glass edge rounded-panel p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <span className="font-mono text-xs text-fg-faint">{i + 1}</span>
                <Avatar name={r.display_name ?? r.username} src={avatarUrl(r.avatar_path)} className="size-12" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Link href={`/u/${r.username}`} target="_blank" className="font-semibold hover:text-volt-bright">{r.display_name ?? `@${r.username}`}</Link>
                    <span className="text-sm text-fg-faint">@{r.username}</span>
                    {r.open_to_work && <span className="rounded-full bg-ev-verified/15 px-2 py-0.5 text-[0.68rem] text-ev-verified">Open to work</span>}
                  </p>
                  {r.headline && <p className="mt-1 text-sm text-fg-muted">{r.headline}</p>}
                  <p className="mt-3 text-sm font-semibold">{r.matched} of {r.total} skills · {r.points} evidence points</p>
                  <ul className="mt-2 grid gap-1 text-xs text-fg-muted">
                    {r.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                  </ul>
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                  <form action={toggleSavedCandidate}>
                    <input type="hidden" name="user_id" value={r.user_id} />
                    <input type="hidden" name="saved" value={r.saved ? "1" : "0"} />
                    <button type="submit" aria-pressed={r.saved} className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3 py-1.5 text-xs text-fg-muted hover:text-fg">
                      {r.saved ? <BookmarkCheck className="size-3.5 text-volt-bright" aria-hidden /> : <Bookmark className="size-3.5" aria-hidden />}
                      {r.saved ? "Saved" : "Save"}
                    </button>
                  </form>
                </div>
              </div>
              <details className="mt-4 sm:pl-[5.5rem]">
                <summary className="cursor-pointer text-sm text-volt-bright">Invite to apply</summary>
                <div className="mt-3 max-w-md"><InviteCandidateForm userId={r.user_id} opportunities={openOpps} /></div>
              </details>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
