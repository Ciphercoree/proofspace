import Link from "next/link";
import { AlertTriangle, ArrowUpRight, CheckCircle2, Info, Plus } from "lucide-react";
import { addChallenge } from "@/app/dashboard/roadmap/actions";
import { LEVEL_LABEL, SUFFICIENCY_LABEL, type Rubric } from "@/lib/assessment/rubric";
import type { AssessmentRow } from "@/lib/db/types";

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) : "");

export function LevelMeter({ level }: { level: number | null }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-2 w-4 rounded-sm ${level !== null && i <= level ? "bg-ev-ai" : "bg-fg/10"}`} />
        ))}
      </span>
      <span className="text-sm">{level ? `${level} · ${LEVEL_LABEL[level as 1 | 2 | 3 | 4]}` : "Not judged"}</span>
    </span>
  );
}

/**
 * A full assessment report. Always states that it is automated guidance,
 * which model produced it, and the rubric version it was scored against.
 */
export function AssessmentReport({
  a,
  rubric,
  canAddToRoadmap = false,
  publicView = false,
}: {
  a: AssessmentRow;
  rubric: Rubric | null;
  canAddToRoadmap?: boolean;
  publicView?: boolean;
}) {
  if (a.status === "pending") {
    return <p className="text-sm text-fg-muted">Assessment requested {fmt(a.created_at)} is still running.</p>;
  }
  if (a.status === "failed" || !a.result) {
    return (
      <p className="flex items-center gap-2 text-sm text-fg-muted">
        <AlertTriangle className="size-4 text-danger" aria-hidden /> Assessment on {fmt(a.created_at)} didn’t complete. {a.error}
      </p>
    );
  }
  const r = a.result;
  const names = new Map(rubric?.criteria.map((c) => [c.id, c.name]));
  return (
    <article className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">AI assessment · {fmt(a.completed_at)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
            <LevelMeter level={a.overall_level} />
            <span className="text-sm text-fg-muted">{a.sufficiency ? SUFFICIENCY_LABEL[a.sufficiency] : ""}</span>
          </div>
        </div>
        {a.promoted ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ev-ai/15 px-3 py-1 text-xs text-ev-ai"><CheckCircle2 className="size-3.5" aria-hidden /> Earned the AI-assessed label</span>
        ) : (
          <span className="rounded-full bg-fg/[0.07] px-3 py-1 text-xs text-fg-muted">Label unchanged</span>
        )}
      </header>

      <p className="text-lg leading-relaxed">{r.summary}</p>

      <section>
        <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">Criteria</h3>
        <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">
          {r.criteria.map((c) => (
            <li key={c.criterion_id} className="grid gap-2 px-4 py-3 sm:grid-cols-[11rem_1fr]">
              <div>
                <p className="text-sm font-semibold">{names.get(c.criterion_id) ?? c.criterion_id}</p>
                <LevelMeter level={c.level} />
              </div>
              <p className="text-sm text-fg-muted">
                {c.rationale}
                {!publicView && c.evidence_refs.length > 0 && <span className="ml-1 font-mono text-xs text-fg-faint">[{c.evidence_refs.join(", ")}]</span>}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {r.strengths.length > 0 && (
          <section>
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">Strengths</h3>
            <ul className="mt-3 space-y-2 text-sm">{r.strengths.map((s, i) => <li key={i} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ev-verified" aria-hidden />{s}</li>)}</ul>
          </section>
        )}
        {r.gaps.length > 0 && (
          <section>
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">Not yet shown</h3>
            <ul className="mt-3 space-y-3 text-sm">{r.gaps.map((g, i) => <li key={i}><strong>{g.title}.</strong> <span className="text-fg-muted">{g.explanation}</span></li>)}</ul>
          </section>
        )}
      </div>

      {!publicView && r.recommendations.length > 0 && (
        <section>
          <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">Recommended next steps</h3>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-fg-muted">{r.recommendations.map((x, i) => <li key={i}>{x}</li>)}</ol>
        </section>
      )}

      {!publicView && r.challenges.length > 0 && (
        <section>
          <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">Suggested challenges</h3>
          <ul className="mt-3 grid gap-3 md:grid-cols-3">
            {r.challenges.map((c, i) => (
              <li key={i} className="flex flex-col rounded-2xl border border-line p-4">
                <span className="font-mono text-[0.62rem] uppercase tracking-[0.14em] text-volt-bright">{c.difficulty}</span>
                <p className="mt-1 font-semibold">{c.title}</p>
                <p className="mt-1 flex-1 text-sm text-fg-muted">{c.brief}</p>
                {canAddToRoadmap && (
                  <form action={addChallenge} className="mt-3">
                    <input type="hidden" name="assessment_id" value={a.id} />
                    <input type="hidden" name="index" value={i} />
                    <button type="submit" className="inline-flex items-center gap-1.5 text-sm text-volt-bright hover:underline"><Plus className="size-4" aria-hidden /> Add to roadmap</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="flex gap-3 rounded-2xl bg-fg/[0.03] p-4 text-xs leading-relaxed text-fg-muted">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <p>
          Automated assessment by {a.provider === "anthropic" ? "Claude" : a.provider} ({a.model}) against the {rubric?.title ?? "published"} rubric
          {rubric ? ` v${rubric.version}` : ""}. It judges only the written evidence{publicView ? "" : ` (${a.evidence.length} item${a.evidence.length === 1 ? "" : "s"})`} and is guidance, not a credential: it is not human-reviewed or verified.
          {r.limitations && ` ${r.limitations}`}
          {!publicView && (
            <Link href="/how-it-works" className="ml-1 inline-flex items-center gap-0.5 text-volt-bright hover:underline">How assessment works <ArrowUpRight className="size-3" aria-hidden /></Link>
          )}
        </p>
      </footer>
    </article>
  );
}
