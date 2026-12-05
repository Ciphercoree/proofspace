import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { decideReview } from "../actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { PendingButton } from "@/components/ui/PendingButton";
import { requireAdmin } from "@/lib/auth/admin";
import { collectEvidence } from "@/lib/data/intelligence";

export const metadata: Metadata = { title: "Human reviews" };

type Pending = {
  id: string; user_id: string; user_skill_id: string; created_at: string; title: string;
  user_skill: { id: string; skill_id: string; proficiency: string } | null;
  subject: { username: string | null; display_name: string | null } | null;
};

export default function ReviewsPage() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Gated />
    </Suspense>
  );
}

/** The heading renders only after the admin check, so nothing here reaches the static shell. */
async function Gated() {
  await requireAdmin();
  return (
    <>
      <DashHeader
        title="Human reviews"
        intro="Read the evidence, judge it against the published rubric, and write down why. Your name and judgement appear on the record. Don’t review your own work or anyone you have a conflict with."
      />
      <Body />
    </>
  );
}

async function Body() {
  const { user, admin } = await requireAdmin();
  const { data } = await admin
    .from("verifications")
    .select("id, user_id, user_skill_id, created_at, title, user_skill:user_skills(id, skill_id, proficiency), subject:profiles!verifications_user_id_fkey(username, display_name)")
    .eq("method", "human_review")
    .eq("status", "pending")
    .order("created_at")
    .limit(25);
  const queue = ((data ?? []) as unknown as Pending[]).filter((p) => p.user_skill);
  if (!queue.length) return <Panel title="Queue is empty"><p className="text-sm text-fg-muted">No reviews waiting.</p></Panel>;

  const details = await Promise.all(
    queue.map(async (p) => {
      const [evidence, { data: latest }] = await Promise.all([
        collectEvidence(admin, p.user_id, p.user_skill!),
        admin.from("assessments").select("overall_level, sufficiency, result, completed_at").eq("user_skill_id", p.user_skill_id).eq("status", "completed").order("completed_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      return { p, evidence, latest: latest as { overall_level: number | null; sufficiency: string | null; result: { summary?: string } | null; completed_at: string } | null };
    }),
  );

  return (
    <ul className="grid gap-5">
      {details.map(({ p, evidence, latest }) => {
        const own = p.user_id === user.id;
        return (
          <li key={p.id} className="glass edge rounded-panel p-6">
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-fg-faint">Requested {formatDate(p.created_at)}</p>
            <h2 className="mt-1 text-xl font-bold">{p.title}</h2>
            <p className="text-sm text-fg-muted">
              {p.subject?.display_name ?? "Member"} {p.subject?.username && <span className="text-fg-faint">@{p.subject.username}</span>} · self-rated {p.user_skill!.proficiency}
            </p>

            <h3 className="mt-5 text-sm font-semibold">Evidence ({evidence.length})</h3>
            <ul className="mt-2 divide-y divide-line rounded-2xl border border-line">
              {evidence.map((e) => (
                <li key={e.key} className="px-4 py-3 text-sm">
                  <p className="font-semibold">{e.title} <span className="font-normal text-fg-faint">· {e.kind}</span></p>
                  {e.project?.summary && <p className="mt-1 text-fg-muted">{e.project.summary}</p>}
                  {e.note && <p className="mt-1 whitespace-pre-line text-fg-muted">{e.note}</p>}
                  <p className="mt-1 flex flex-wrap gap-3 text-xs">
                    {[e.url, e.project?.repo_url, e.project?.demo_url].filter((u): u is string => Boolean(u)).map((u) => (
                      <a key={u} href={u} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all text-volt-bright hover:underline">{u} <ExternalLink className="size-3" aria-hidden /></a>
                    ))}
                    {e.project && p.subject?.username && e.project.status === "published" && (
                      <Link href={`/u/${p.subject.username}/${e.project.slug}`} target="_blank" className="text-volt-bright hover:underline">Project page</Link>
                    )}
                  </p>
                </li>
              ))}
              {!evidence.length && <li className="px-4 py-3 text-sm text-fg-faint">No evidence attached. Rejecting with a note asking for some is reasonable.</li>}
            </ul>
            {latest && (
              <p className="mt-3 text-xs text-fg-faint">
                Latest AI assessment ({formatDate(latest.completed_at)}): level {latest.overall_level ?? "–"}, {latest.sufficiency}. {latest.result?.summary ?? ""}
              </p>
            )}

            {own ? (
              <p className="mt-5 text-sm text-warn">This is your own request. Another reviewer has to decide it.</p>
            ) : (
              <form action={decideReview} className="mt-5 grid gap-3">
                <input type="hidden" name="id" value={p.id} />
                <label className="text-sm">
                  <span className="mb-1.5 block font-semibold">Judgement (shown on the record)</span>
                  <textarea name="judgement" required minLength={40} maxLength={2000} rows={5} className="field" placeholder="What the evidence shows, what it doesn’t, and how it maps to the rubric." />
                </label>
                <div className="flex flex-wrap gap-3">
                  <PendingButton name="decision" value="verified" className="rounded-full bg-volt-fill px-5 py-2.5 text-sm font-semibold text-volt-ink">Convincing: mark reviewed</PendingButton>
                  <PendingButton name="decision" value="rejected" className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-semibold hover:border-fg/60">Not enough yet</PendingButton>
                </div>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
