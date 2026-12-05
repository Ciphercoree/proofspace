import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, FolderGit2, Plus } from "lucide-react";
import { respondToInvitation } from "./collab-actions";
import { CompletionRing } from "@/components/dashboard/CompletionRing";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel, StatusPill } from "@/components/dashboard/Panel";
import { getNotifications } from "@/lib/data/social";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { requireMember } from "@/lib/auth/dal";
import { getMyInvitations, getMyProjects, getMySkills } from "@/lib/data/me";
import { getMyRoadmap } from "@/lib/data/intelligence";
import { getMemberContext, listOpportunities } from "@/lib/data/opportunities";
import { matchOpportunity } from "@/lib/matching/match";
import { MatchMeter } from "@/components/opportunities/bits";
import { planRoadmap, readiness } from "@/lib/growth/plan";
import { LEVEL_LABEL } from "@/lib/assessment/rubric";
import { createClient } from "@/lib/supabase/server";
import { EVIDENCE_LEVELS, evidence } from "@/lib/evidence";
import { profileCompletion } from "@/lib/profile-completion";

export default function DashboardPage(props: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Overview searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Overview({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const { profile } = await requireMember();
  const [skills, projects, invitations, sp] = await Promise.all([getMySkills(), getMyProjects(), getMyInvitations(), searchParams]);
  const published = projects.filter((p) => p.status === "published");
  const completion = profileCompletion(profile, {
    skills: skills.length,
    publishedProjects: published.length,
    projectsWithSkills: projects.filter((p) => p.skill_count > 0).length,
  });
  const byLevel = Object.fromEntries(EVIDENCE_LEVELS.map((l) => [l, skills.filter((s) => s.evidence_level === l).length]));
  const firstName = (profile.display_name ?? "").split(" ")[0];

  return (
    <>
      {sp.welcome && (
        <p role="status" className="mb-8 rounded-2xl border border-volt/40 bg-volt/[0.08] p-4 text-sm">
          <strong>Welcome to PROOFSPACE{firstName ? `, ${firstName}` : ""}.</strong> Your profile is private until you choose to make it public.
        </p>
      )}
      {sp.password === "updated" && (
        <p role="status" className="mb-8 rounded-2xl border border-ev-verified/40 bg-ev-verified/[0.08] p-4 text-sm">Your password was updated.</p>
      )}

      <DashHeader title={firstName ? `Hello, ${firstName}.` : "Your dashboard"} intro="Here’s where your profile stands, based only on what you’ve added.">
        <Link href="/dashboard/projects/new" className="inline-flex items-center gap-2 rounded-full bg-volt-fill px-5 py-3 text-sm font-semibold text-volt-ink">
          <Plus className="size-4" aria-hidden /> New project
        </Link>
      </DashHeader>

      {invitations.length > 0 && (
        <Panel title="Collaboration invitations" className="mb-5">
          <ul className="space-y-3">
            {invitations.map((inv) => (
              <li key={inv.project_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-fg/[0.04] px-4 py-3">
                <span className="text-sm">
                  You were invited to <strong>{inv.project?.title ?? "a project"}</strong>
                  {inv.role ? ` as ${inv.role}` : ""}.
                </span>
                <form action={respondToInvitation} className="flex gap-2">
                  <input type="hidden" name="project_id" value={inv.project_id} />
                  <button name="answer" value="decline" className="rounded-full px-3 py-1.5 text-sm text-fg-muted hover:text-fg">Decline</button>
                  <button name="answer" value="accept" className="rounded-full bg-volt-fill px-3.5 py-1.5 text-sm font-semibold text-volt-ink">Accept</button>
                </form>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Profile completion">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <CompletionRing percent={completion.percent} />
            <ul className="flex-1 space-y-2">
              {completion.items.map((i) => (
                <li key={i.id}>
                  {i.done ? (
                    <span className="flex items-center gap-2.5 text-sm text-fg-faint line-through">
                      <Check className="size-4 text-ev-verified" aria-hidden /> {i.label}
                    </span>
                  ) : (
                    <Link href={i.href} className="group flex items-center gap-2.5 text-sm text-fg-muted hover:text-fg">
                      <span className="size-4 rounded-full border border-line-strong" aria-hidden /> {i.label}
                      <ArrowRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel title="Skills" action={{ href: "/dashboard/skills", label: "Manage" }}>
          {skills.length ? (
            <>
              <dl className="grid grid-cols-4 gap-2">
                {EVIDENCE_LEVELS.map((l) => (
                  <div key={l} className="rounded-xl bg-fg/[0.04] p-3">
                    <dt className="flex items-center gap-1.5 text-[0.7rem] text-fg-muted">
                      <EvidenceDot level={l} className="size-2" /> {evidence[l].short}
                    </dt>
                    <dd className="mt-1 font-display text-2xl font-bold">{byLevel[l]}</dd>
                  </div>
                ))}
              </dl>
              <ul className="mt-5 flex flex-wrap gap-2">
                {skills.slice(0, 14).map((s) => (
                  <li key={s.id} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm">
                    <EvidenceDot level={s.evidence_level} className="size-2" /> {s.skill.name}
                  </li>
                ))}
              </ul>
              {byLevel.self === skills.length && (
                <p className="mt-5 text-sm text-fg-faint">All your skills are self-reported for now. Add evidence on a skill’s page, then request an assessment.</p>
              )}
            </>
          ) : (
            <Empty text="No skills yet. Add the ones you want to prove." href="/dashboard/skills" cta="Add skills" />
          )}
        </Panel>

        <Panel title="Projects" action={projects.length ? { href: "/dashboard/projects", label: "All projects" } : undefined} className="xl:col-span-2">
          {projects.length ? (
            <ul className="divide-y divide-line">
              {projects.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <Link href={`/dashboard/projects/${p.id}`} className="flex items-center gap-4 py-3.5 transition-colors hover:text-volt-bright">
                    <FolderGit2 className="size-4 shrink-0 text-fg-faint" aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.title}</span>
                    <span className="hidden text-xs text-fg-faint sm:inline">{p.skill_count} skills · {p.asset_count} files</span>
                    <StatusPill status={p.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty text="Projects are your evidence. Add the first thing you built, finished or not." href="/dashboard/projects/new" cta="Create a project" />
          )}
        </Panel>

        <IntelligencePanels />
        <Suspense fallback={<div className="h-48 animate-pulse rounded-panel bg-fg/[0.04]" aria-hidden />}>
          <RecommendedPanel />
        </Suspense>
        <Suspense fallback={<div className="h-48 animate-pulse rounded-panel bg-fg/[0.04]" aria-hidden />}>
          <ActivityPanel />
        </Suspense>
      </div>
    </>
  );
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong p-6 text-center">
      <p className="text-sm text-fg-muted">{text}</p>
      <Link href={href} className="mt-4 inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-fg/60">
        {cta} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}

async function IntelligencePanels() {
  const db = await createClient();
  const [{ data: recent }, rm] = await Promise.all([
    db
      .from("assessments")
      .select("id, user_skill_id, status, overall_level, promoted, created_at, skill:skills(name)")
      .order("created_at", { ascending: false })
      .limit(4),
    getMyRoadmap(),
  ]);
  const rows = (recent ?? []) as unknown as { id: string; user_skill_id: string; status: string; overall_level: number | null; promoted: boolean; created_at: string; skill: { name: string } }[];
  const next = rm.role ? planRoadmap(rm.role.skills, rm.held).find((m) => !m.met) : null;
  const ready = rm.role ? readiness(rm.role.skills, rm.held) : null;
  return (
    <>
      <Panel title="Assessments" action={{ href: "/dashboard/skills", label: "Your skills" }}>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((a) => (
              <li key={a.id}>
                <Link href={`/dashboard/skills/${a.user_skill_id}`} className="flex items-center gap-3 py-3 text-sm hover:text-volt-bright">
                  <span className="min-w-0 flex-1 truncate font-semibold">{a.skill.name}</span>
                  <span className="text-xs text-fg-muted">
                    {a.status === "completed" ? (a.overall_level ? `${a.overall_level} · ${LEVEL_LABEL[a.overall_level as 1 | 2 | 3 | 4]}` : "Not enough to judge") : a.status}
                  </span>
                  {a.promoted && <EvidenceDot level="ai" />}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="Open a skill, attach evidence, and request an assessment against the published rubric." href="/dashboard/skills" cta="Go to skills" />
        )}
      </Panel>
      <Panel title="Roadmap" action={rm.role ? { href: "/dashboard/roadmap", label: "Open roadmap" } : undefined}>
        {rm.role && ready ? (
          <div>
            <p className="text-sm text-fg-muted">Working towards</p>
            <p className="text-xl font-bold tracking-tight">{rm.role.title}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-fg/10" role="progressbar" aria-valuenow={ready.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Role coverage">
              <div className="h-full rounded-full bg-ev-verified" style={{ width: `${ready.percent}%` }} />
            </div>
            <p className="mt-2 text-xs text-fg-faint">{ready.percent}% coverage · {ready.evidenced} of {ready.total} skills evidenced</p>
            {next && <p className="mt-4 text-sm"><span className="text-fg-faint">Next:</span> {next.title}</p>}
          </div>
        ) : (
          <Empty text="Choose a target role and get a plan built from the skills and evidence you actually have." href="/dashboard/roadmap" cta="Start a roadmap" />
        )}
      </Panel>
    </>
  );
}

/** The latest notifications. Nothing here is generated for show: each line is a real event. */
async function ActivityPanel() {
  const items = await getNotifications(5);
  return (
    <Panel title="Activity" action={{ href: "/dashboard/notifications", label: "All notifications" }}>
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((n) => (
            <li key={n.id} className="flex items-center gap-3 py-3 text-sm">
              <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-volt-bright"}`} />
              <span className={`min-w-0 flex-1 truncate ${n.read_at ? "text-fg-muted" : "font-semibold"}`}>{n.title}</span>
              <span className="shrink-0 text-xs text-fg-faint">{new Date(n.created_at).toLocaleDateString("en", { day: "numeric", month: "short" })}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">Messages, application updates, invitations and verification decisions will appear here.</p>
      )}
    </Panel>
  );
}

/** Open opportunities ranked by skill match. Only listings that use at least one of your skills are shown. */
async function RecommendedPanel() {
  const [list, me] = await Promise.all([
    listOpportunities({ q: "", category: null, mode: null, location: "", skill: null }),
    getMemberContext(),
  ]);
  const ranked = list
    .filter((o) => !me.applied[o.id])
    .map((o) => ({ o, m: matchOpportunity(o.skills, me.held) }))
    .filter((r) => r.m.score !== null && r.m.score > 0)
    .sort((a, b) => b.m.score! - a.m.score! || a.o.title.localeCompare(b.o.title))
    .slice(0, 4);
  return (
    <Panel title="Matched opportunities" action={{ href: "/opportunities", label: "Browse all" }}>
      {ranked.length ? (
        <ul className="divide-y divide-line">
          {ranked.map(({ o, m }) => (
            <li key={o.id}>
              <Link href={`/opportunities/${o.id}`} className="flex flex-col gap-1.5 py-3.5 hover:text-volt-bright">
                <span className="font-semibold">{o.title}</span>
                <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
                  <span>{o.org.name} · {m.summary}</span>
                  <MatchMeter match={m} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">
          {list.length
            ? "None of the open opportunities use your skills yet. Add skills and evidence to see matches here."
            : "No opportunities are open yet. Matches appear here, with the reason for each, as organisations publish them."}
        </p>
      )}
    </Panel>
  );
}
