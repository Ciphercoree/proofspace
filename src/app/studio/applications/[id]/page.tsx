import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { sendTeamMessage, setApplicationStatus } from "@/app/studio/actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { Panel } from "@/components/dashboard/Panel";
import { AppStatusPill, formatDate } from "@/components/opportunities/bits";
import { Thread } from "@/components/opportunities/Thread";
import { NoteForm } from "@/components/studio/forms";
import { Avatar } from "@/components/ui/Avatar";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { LEVEL_LABEL, SUFFICIENCY_LABEL, type Sufficiency } from "@/lib/assessment/rubric";
import { getTeamApplication } from "@/lib/data/studio";
import { evidence } from "@/lib/evidence";
import { matchOpportunity, type MatchStage } from "@/lib/matching/match";
import { APP_STATUS, TEAM_STATUSES } from "@/lib/opportunities";
import { avatarUrl } from "@/lib/supabase/env";
import { needOrg } from "@/lib/studio-ui";

export const metadata: Metadata = { title: "Application" };

const TEAM_REASON: Record<MatchStage, string> = {
  missing: "not among the skills they shared",
  claimed: "self-reported, no published project uses it",
  evidenced: "used in at least one published project",
  assessed: "assessed against the published rubric",
};

export default function TeamApplicationPage({ params }: PageProps<"/studio/applications/[id]">) {
  return (
    <>
      <Link href="/studio/pipeline" className="mb-8 inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Pipeline
      </Link>
      <Suspense fallback={<DashSkeleton />}>
        <Body params={params} />
      </Suspense>
    </>
  );
}

async function Body({ params }: { params: PageProps<"/studio/applications/[id]">["params"] }) {
  const { id } = await params;
  const { user, org } = await needOrg(`/studio/applications/${id}`);
  const data = await getTeamApplication(org.id, id);
  if (!data) notFound();
  const { application: a, skills, notes, messages, team } = data;
  const s = a.snapshot;
  const name = s.profile?.display_name ?? `@${s.profile?.username ?? "unknown"}`;
  const teamName = new Map(team.map((t) => [t.user_id, t.display_name ?? (t.username ? `@${t.username}` : "A teammate")]));

  // Matching uses only what the applicant shared: skills, evidence level, and which published projects use each skill.
  const projectUse = new Map<string, number>();
  for (const p of s.projects) for (const k of p.skills) projectUse.set(k, (projectUse.get(k) ?? 0) + 1);
  const match = matchOpportunity(skills, s.skills.map((k) => ({ skill_id: k.skill_id, evidence_level: k.evidence_level, evidence_count: projectUse.get(k.skill_id) ?? 0 })));
  const frozen = a.status === "withdrawn";

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Avatar name={name} src={avatarUrl(s.profile?.avatar_path)} className="size-16 text-xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{name}</h1>
          {s.profile?.headline && <p className="mt-1 text-fg-muted">{s.profile.headline}</p>}
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <AppStatusPill status={a.status} /> for <Link href={`/studio/opportunities/${a.opportunity.id}`} className="text-volt-bright underline-offset-4 hover:underline">{a.opportunity.title}</Link> · applied {formatDate(a.created_at)}
          </p>
        </div>
        {s.profile?.visibility === "public" && (
          <Link href={`/u/${s.profile.username}`} target="_blank" className="inline-flex items-center gap-1.5 text-sm text-volt-bright underline-offset-4 hover:underline">
            Live profile <ExternalLink className="size-3.5" aria-hidden />
          </Link>
        )}
      </header>

      {!frozen ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Move to stage">
          {TEAM_STATUSES.map((st) => (
            <form key={st} action={setApplicationStatus}>
              <input type="hidden" name="id" value={a.id} />
              <input type="hidden" name="status" value={st} />
              <button
                type="submit"
                aria-pressed={a.status === st}
                disabled={a.status === st}
                className={`rounded-full px-3.5 py-2 text-xs transition-colors ${a.status === st ? "bg-volt text-volt-ink" : "border border-line-strong text-fg-muted hover:text-fg"}`}
              >
                {APP_STATUS[st].label}
              </button>
            </form>
          ))}
        </div>
      ) : (
        <p className="text-sm text-fg-muted">The candidate withdrew this application, so it can’t be moved.</p>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-6">
          {a.cover_note && (
            <Panel title="Their note">
              <p className="whitespace-pre-line text-sm leading-relaxed">{a.cover_note}</p>
            </Panel>
          )}

          <Panel title="Skill match">
            {match.score === null ? (
              <p className="text-sm text-fg-muted">This opportunity names no skills, so there’s nothing to match on.</p>
            ) : (
              <>
                <p className="text-sm font-semibold">
                  {match.requiredHeld} of {match.requiredTotal} required skills · {match.score}% weighted match
                </p>
                <ul className="mt-4 grid gap-2">
                  {match.lines.map((l) => (
                    <li key={l.skill_id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5 text-sm">
                      <span>{l.name} <span className="ml-1 text-xs text-fg-faint">{l.importance === "required" ? "Required" : "Nice to have"}</span></span>
                      <span className="text-right text-xs text-fg-muted">{TEAM_REASON[l.stage]}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-fg-faint">
                  Worked out only from the skills they shared and the evidence behind each. No other personal information is used. Treat it as a starting point for reading their work, not a verdict.
                </p>
              </>
            )}
          </Panel>

          <Panel title={`Skills they shared (${s.skills.length})`}>
            {s.skills.length ? (
              <ul className="grid gap-3">
                {s.skills.map((k) => (
                  <li key={k.skill_id} className="rounded-xl border border-line p-3.5 text-sm">
                    <p className="flex flex-wrap items-center gap-2">
                      <EvidenceDot level={k.evidence_level} /> <span className="font-semibold">{k.name}</span>
                      <span className="text-xs text-fg-faint">{evidence[k.evidence_level].label} · {k.proficiency}</span>
                    </p>
                    {k.assessment?.level && (
                      <p className="mt-2 text-xs text-fg-muted">
                        AI assessment: {LEVEL_LABEL[k.assessment.level as 1 | 2 | 3 | 4]}
                        {k.assessment.sufficiency ? `, ${SUFFICIENCY_LABEL[k.assessment.sufficiency as Sufficiency].toLowerCase()}` : ""} · {formatDate(k.assessment.completed_at)}
                        {k.assessment.summary ? <span className="mt-1 block text-fg-faint">{k.assessment.summary}</span> : null}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">They didn’t have any public skills when they applied.</p>
            )}
            <p className="mt-4 text-xs text-fg-faint">AI assessments are guidance against a published rubric, not credentials.</p>
          </Panel>

          <Panel title={`Published projects (${s.projects.length})`}>
            {s.projects.length ? (
              <ul className="grid gap-3">
                {s.projects.map((p) => (
                  <li key={p.id} className="rounded-xl border border-line p-3.5 text-sm">
                    <p className="font-semibold">{p.title}</p>
                    {p.summary && <p className="mt-1 text-fg-muted">{p.summary}</p>}
                    <p className="mt-2 flex flex-wrap gap-3 text-xs">
                      {s.profile?.visibility === "public" && <Link href={`/u/${s.profile.username}/${p.slug}`} target="_blank" className="text-volt-bright underline-offset-4 hover:underline">Project page</Link>}
                      {p.repo_url && <a href={p.repo_url} target="_blank" rel="noopener noreferrer nofollow" className="text-volt-bright underline-offset-4 hover:underline">Code</a>}
                      {p.demo_url && <a href={p.demo_url} target="_blank" rel="noopener noreferrer nofollow" className="text-volt-bright underline-offset-4 hover:underline">Live demo</a>}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">No published projects when they applied.</p>
            )}
          </Panel>
          <p className="text-xs text-fg-faint">This is a copy of what they shared on {formatDate(s.shared_at)}.</p>
        </div>

        <div className="grid content-start gap-6">
          <Panel title="Messages">
            <Thread
              applicationId={a.id}
              action={sendTeamMessage}
              emptyText="No messages yet. Messages go to the candidate’s Applications dashboard."
              closed={frozen ? "The candidate withdrew, so the thread is closed." : null}
              items={messages.map((m) => ({
                id: m.id,
                mine: m.sender_id === user.id,
                author: m.sender_id === a.applicant_id ? name : m.sender_id === user.id ? "You" : teamName.get(m.sender_id ?? "") ?? "Your team",
                body: m.body,
                at: formatDate(m.created_at),
              }))}
            />
          </Panel>
          <Panel title="Team notes">
            {notes.length > 0 && (
              <ul className="mb-5 grid gap-3">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-xl bg-fg/[0.04] p-3 text-sm">
                    <p className="mb-1 text-xs text-fg-faint">{teamName.get(n.author_id ?? "") ?? "Former teammate"} · {formatDate(n.created_at)}</p>
                    <p className="whitespace-pre-line">{n.body}</p>
                  </li>
                ))}
              </ul>
            )}
            <NoteForm applicationId={a.id} count={notes.length} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
