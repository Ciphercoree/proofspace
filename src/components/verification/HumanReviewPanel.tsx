import Link from "next/link";
import { BadgeCheck, Clock, XCircle } from "lucide-react";
import { requestHumanReview, withdrawHumanReview } from "@/app/dashboard/skills/[id]/actions";
import { Panel } from "@/components/dashboard/Panel";
import { PendingButton } from "@/components/ui/PendingButton";
import type { Verification } from "@/lib/db/types";
import { MEMBER_PLANS, type MemberPlan } from "@/lib/plans";

const RESULT: Record<string, { tone: "ok" | "bad"; text: string }> = {
  requested: { tone: "ok", text: "Requested. A reviewer will read your evidence and write a judgement. You’ll get a notification when it’s decided." },
  withdrawn: { tone: "ok", text: "Request withdrawn." },
  open: { tone: "bad", text: "There’s already an open review for this skill." },
  limit: { tone: "bad", text: `You’ve used this month’s ${MEMBER_PLANS.pro.humanReviewsPerMonth} human reviews. They reset on the 1st.` },
  pro: { tone: "bad", text: "Human review is part of Pro." },
  slow: { tone: "bad", text: "Too many requests in a short time. Please try again later." },
  error: { tone: "bad", text: "Something went wrong. Please try again." },
};

const fmt = (d: string) => new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

export function HumanReviewPanel({
  userSkillId,
  plan,
  usedThisMonth,
  hasEvidence,
  records,
  result,
}: {
  userSkillId: string;
  plan: MemberPlan;
  usedThisMonth: number;
  hasEvidence: boolean;
  records: Verification[];
  result?: string;
}) {
  const pending = records.find((r) => r.status === "pending");
  const decided = records.filter((r) => r.status !== "pending");
  const allowance = MEMBER_PLANS[plan].humanReviewsPerMonth;
  const msg = result ? RESULT[result] : undefined;

  return (
    <section id="human-review" className="scroll-mt-28">
      <Panel title="Human review">
        <p className="max-w-2xl text-sm leading-relaxed text-fg-muted">
          A PROOFSPACE reviewer, a person, reads the evidence above and writes a judgement against the same rubric. If they find it convincing,
          the skill shows as <strong className="text-fg">Reviewed</strong> with the reviewer’s name, date and judgement. It’s a considered opinion
          about this evidence, not an accreditation or a guarantee of competence.
        </p>
        {msg && (
          <p role="status" className={`mt-4 rounded-xl border px-4 py-3 text-sm ${msg.tone === "ok" ? "border-volt/40 bg-volt/[0.08]" : "border-danger/40 text-danger"}`}>{msg.text}</p>
        )}

        {decided.length > 0 && (
          <ul className="mt-5 space-y-3">
            {decided.map((r) => (
              <li key={r.id} className="rounded-2xl border border-line p-4 text-sm">
                <p className="inline-flex items-center gap-2 font-semibold">
                  {r.status === "verified" ? <BadgeCheck className="size-4 text-ev-verified" aria-hidden /> : <XCircle className="size-4 text-fg-faint" aria-hidden />}
                  {r.status === "verified" ? "Reviewed: convincing" : r.status === "revoked" ? "Withdrawn by PROOFSPACE" : "Reviewed: not enough yet"}
                  {r.decided_at && <span className="font-normal text-fg-faint">· {fmt(r.decided_at)}{r.issuer_name ? ` · ${r.issuer_name}` : ""}</span>}
                </p>
                {r.summary && <p className="mt-2 whitespace-pre-line text-fg-muted">{r.summary}</p>}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5">
          {pending ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-line p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="inline-flex items-center gap-2 text-sm"><Clock className="size-4 text-volt-bright" aria-hidden /> Requested {fmt(pending.created_at)}. Waiting for a reviewer.</p>
              <form action={withdrawHumanReview}>
                <input type="hidden" name="id" value={pending.id} />
                <input type="hidden" name="user_skill_id" value={userSkillId} />
                <PendingButton className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold hover:border-fg/60">Withdraw request</PendingButton>
              </form>
            </div>
          ) : plan !== "pro" ? (
            <p className="text-sm text-fg-muted">
              Human review is part of Pro ({MEMBER_PLANS.pro.humanReviewsPerMonth} a month). <Link href="/dashboard/billing" className="text-volt-bright underline-offset-4 hover:underline">See plans</Link>
            </p>
          ) : !hasEvidence ? (
            <p className="text-sm text-fg-faint">Add evidence first, so the reviewer has something to read.</p>
          ) : (
            <form action={requestHumanReview} className="flex flex-wrap items-center gap-4">
              <input type="hidden" name="user_skill_id" value={userSkillId} />
              <PendingButton pendingLabel="Requesting…" className="rounded-full bg-volt px-5 py-3 text-sm font-semibold text-volt-ink">Request a human review</PendingButton>
              <span className="text-xs text-fg-faint">{Math.max(0, allowance - usedThisMonth)} of {allowance} left this month</span>
            </form>
          )}
        </div>
      </Panel>
    </section>
  );
}
