import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, FolderGit2, Plus } from "lucide-react";
import { respondToInvitation } from "./collab-actions";
import { CompletionRing } from "@/components/dashboard/CompletionRing";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { ComingPanel, DashHeader, Panel, StatusPill } from "@/components/dashboard/Panel";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { requireMember } from "@/lib/auth/dal";
import { getMyInvitations, getMyProjects, getMySkills } from "@/lib/data/me";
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
        <Link href="/dashboard/projects/new" className="inline-flex items-center gap-2 rounded-full bg-volt px-5 py-3 text-sm font-semibold text-volt-ink">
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
                  <button name="answer" value="accept" className="rounded-full bg-volt px-3.5 py-1.5 text-sm font-semibold text-volt-ink">Accept</button>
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
                <p className="mt-5 text-sm text-fg-faint">All your skills are self-reported for now. Assessments arrive in Phase 3.</p>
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

        <ComingPanel title="Assessments" phase={3} body="Submit a project as evidence for a skill and get rubric-based feedback. Your assessment history will appear here." />
        <ComingPanel title="Development roadmap" phase={3} body="Choose a target role and get a plan built from your actual skills and evidence." />
        <ComingPanel title="Opportunity recommendations" phase={4} body="Opportunities matched to what you’ve demonstrated, with the reasons for each match." />
        <ComingPanel title="Achievements and notifications" phase={5} body="Verification records, collaboration updates and other activity." />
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
