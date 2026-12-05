import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink, FileText, FolderGit2, Link2, Trash2 } from "lucide-react";
import { removeEvidence } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { Panel } from "@/components/dashboard/Panel";
import { AssessButton } from "@/components/intelligence/AssessButton";
import { AssessmentReport } from "@/components/intelligence/AssessmentReport";
import { EvidenceForm } from "@/components/intelligence/EvidenceForm";
import { RubricView } from "@/components/intelligence/RubricView";
import { EvidenceBadge } from "@/components/ui/EvidenceBadge";
import { assessmentsEnabled } from "@/lib/ai";
import { HumanReviewPanel } from "@/components/verification/HumanReviewPanel";
import type { Verification } from "@/lib/db/types";
import { ASSESSMENTS_PER_DAY, MEMBER_PLANS, asMemberPlan, startOfMonthUtc } from "@/lib/plans";
import { getMySkillDetail } from "@/lib/data/intelligence";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Skill" };

export default function SkillDetailPage(props: PageProps<"/dashboard/skills/[id]">) {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Detail params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const fmt = (d: string) => new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
const KIND_ICON = { project: FolderGit2, link: Link2, note: FileText };

async function Detail({ params, searchParams }: { params: PageProps<"/dashboard/skills/[id]">["params"]; searchParams: PageProps<"/dashboard/skills/[id]">["searchParams"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const data = await getMySkillDetail(id);
  if (!data) notFound();
  const { userSkill: us, evidence, assessments, related, citable, rubric } = data;
  const db = await createClient();
  const [{ data: roadmap }, { data: planRow }, { data: reviews }, { count: reviewsThisMonth }, sp] = await Promise.all([
    db.from("roadmaps").select("id").eq("status", "active").maybeSingle(),
    db.rpc("my_plan"),
    db.from("verifications").select("*").eq("user_skill_id", us.id).eq("method", "human_review").order("created_at", { ascending: false }),
    db.from("verifications").select("id", { count: "exact", head: true }).eq("user_id", us.user_id).eq("method", "human_review").gte("created_at", startOfMonthUtc()),
    searchParams,
  ]);
  const plan = asMemberPlan(planRow);
  const latest = assessments.find((a) => a.status === "completed");
  const enabled = assessmentsEnabled() && Boolean(supabaseAdmin());

  const disabledReason = !enabled
    ? "AI assessment isn’t switched on for this deployment yet."
    : !evidence.length
      ? "Add at least one piece of evidence first."
      : null;

  return (
    <div className="space-y-6">
      <Link href="/dashboard/skills" className="inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> All skills
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">{us.skill.category?.name ?? "Custom skill"}</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">{us.skill.name}</h1>
          <p className="mt-3 text-sm text-fg-muted">
            Self-rated <strong className="text-fg">{us.proficiency}</strong> · added {fmt(us.created_at)} · {us.is_public ? "shown on your public profile" : "hidden from your public profile"}
          </p>
        </div>
        <EvidenceBadge level={us.evidence_level} />
      </header>

      <Panel title={`Evidence (${evidence.length})`}>
        {evidence.length ? (
          <ul className="mb-6 divide-y divide-line rounded-2xl border border-line">
            {evidence.map((e) => {
              const Icon = KIND_ICON[e.kind];
              return (
                <li key={e.key} className="flex items-start gap-3 px-4 py-3">
                  <Icon className="mt-0.5 size-4 shrink-0 text-fg-faint" aria-hidden />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">
                      {e.project && e.project.owner_id === us.user_id ? (
                        <Link href={`/dashboard/projects/${e.project.id}`} className="hover:text-volt-bright">{e.title}</Link>
                      ) : (
                        e.title
                      )}
                      {e.project?.status === "draft" && <span className="ml-2 font-mono text-[0.62rem] uppercase text-fg-faint">draft</span>}
                    </p>
                    {e.url && <a href={e.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-xs text-fg-muted hover:text-fg">{e.url} <ExternalLink className="size-3" aria-hidden /></a>}
                    {e.note && <p className="mt-1 line-clamp-2 text-fg-muted">{e.note}</p>}
                    {e.project?.summary && <p className="mt-1 line-clamp-1 text-fg-muted">{e.project.summary}</p>}
                    <p className="mt-1 text-xs text-fg-faint">{e.source === "linked" ? "This project lists the skill" : `Attached ${e.created_at ? fmt(e.created_at) : ""}`}</p>
                  </div>
                  {e.evidence_id && (
                    <form action={removeEvidence}>
                      <input type="hidden" name="id" value={e.evidence_id} />
                      <button type="submit" aria-label={`Remove ${e.title}`} className="grid size-8 place-items-center rounded-lg text-fg-faint hover:bg-danger/10 hover:text-danger"><Trash2 className="size-4" aria-hidden /></button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mb-6 text-sm text-fg-muted">Nothing backs this skill yet. Attach a project, a link or a written note about work you did.</p>
        )}
        <EvidenceForm userSkillId={us.id} projects={citable} />
      </Panel>

      <Panel title="AI assessment">
        <p className="mb-4 max-w-2xl text-sm text-fg-muted">
          An AI model reads your evidence and scores it against this published rubric. You’ll see every criterion, score and reason. It’s guidance, not a credential,
          and it never makes a skill “verified”. {MEMBER_PLANS[plan].label} includes {MEMBER_PLANS[plan].assessmentsPerMonth} a month, at most {ASSESSMENTS_PER_DAY} a day.{us.is_public ? " Because this skill is public, the latest result’s summary appears on your profile." : ""}
        </p>
        {rubric && <div className="mb-5"><RubricView rubric={rubric} /></div>}
        <AssessButton userSkillId={us.id} disabledReason={disabledReason} />
      </Panel>

      <HumanReviewPanel
        userSkillId={us.id}
        plan={plan}
        usedThisMonth={reviewsThisMonth ?? 0}
        hasEvidence={evidence.length > 0}
        records={(reviews ?? []) as Verification[]}
        result={typeof sp.review === "string" ? sp.review : undefined}
      />

      {latest && (
        <Panel title="Latest report">
          <AssessmentReport a={latest} rubric={rubric} canAddToRoadmap={Boolean(roadmap)} />
          {!roadmap && latest.result?.challenges.length ? (
            <p className="mt-4 text-sm text-fg-muted">
              <Link href="/dashboard/roadmap" className="text-volt-bright hover:underline">Start a roadmap</Link> to add these challenges to it.
            </p>
          ) : null}
        </Panel>
      )}

      {assessments.length > 1 && (
        <Panel title="History">
          <ul className="space-y-3">
            {assessments.filter((a) => a !== latest).map((a) => (
              <li key={a.id} className="rounded-2xl border border-line p-4">
                <details>
                  <summary className="cursor-pointer text-sm">
                    {fmt(a.created_at)} · {a.status === "completed" ? `level ${a.overall_level ?? "–"}, ${a.sufficiency}` : a.status}
                  </summary>
                  <div className="mt-4"><AssessmentReport a={a} rubric={rubric} /></div>
                </details>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {related.length > 0 && (
        <Panel title="Related skills">
          <ul className="flex flex-wrap gap-2">
            {related.map((r) => <li key={r.skill_id} className="rounded-full border border-line px-3 py-1.5 text-sm">{r.name}</li>)}
          </ul>
        </Panel>
      )}
    </div>
  );
}
