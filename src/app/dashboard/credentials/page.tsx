import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BadgeCheck, Building2, FolderGit2, UserCheck } from "lucide-react";
import { answerCredential, removeRecord } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { PendingButton } from "@/components/ui/PendingButton";
import { requireMember } from "@/lib/auth/dal";
import type { Verification, VerificationMethod, VerificationStatus } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";
import { METHOD_LABEL, hasExpired } from "@/lib/verification/labels";

export const metadata: Metadata = { title: "Verification" };

const ICON: Record<VerificationMethod, typeof BadgeCheck> = { github_repo: FolderGit2, human_review: UserCheck, org_credential: Building2 };
const STATUS: Record<VerificationStatus, string> = { pending: "Pending", verified: "Active", rejected: "Declined or not passed", revoked: "Revoked" };

type Row = Verification & {
  project: { title: string } | null;
  skill: { name: string } | null;
  issuer_org: { slug: string; name: string; verified_at: string | null } | null;
};

export default function CredentialsPage() {
  return (
    <>
      <DashHeader
        title="Verification"
        intro="Every verification record about you: how it was checked, who checked it, when, and when it expires. You can remove any of them from your profile."
      />
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  const { user } = await requireMember("/dashboard/credentials");
  const db = await createClient();
  const { data } = await db
    .from("verifications")
    .select("*, project:projects(title), skill:skills(name), issuer_org:organizations(slug, name, verified_at)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const offers = rows.filter((r) => r.method === "org_credential" && r.status === "pending");
  const rest = rows.filter((r) => !offers.includes(r));

  return (
    <div className="grid gap-6">
      {offers.length > 0 && (
        <Panel title="Credentials offered to you">
          <ul className="grid gap-3">
            {offers.map((o) => (
              <li key={o.id} className="rounded-2xl border border-line p-4">
                <p className="font-semibold">{o.title}</p>
                <p className="text-sm text-fg-muted">
                  From {o.issuer_org ? <Link href={`/orgs/${o.issuer_org.slug}`} className="text-volt-bright underline-offset-4 hover:underline">{o.issuer_org.name}</Link> : o.issuer_name}
                  {o.skill ? ` · ${o.skill.name}` : ""}
                  {o.expires_at ? ` · expires ${formatDate(o.expires_at)}` : ""}
                </p>
                {o.summary && <p className="mt-2 whitespace-pre-line text-sm text-fg-muted">{o.summary}</p>}
                <p className="mt-2 text-xs text-fg-faint">
                  {o.issuer_org?.verified_at
                    ? "PROOFSPACE has verified this organisation, so accepting marks the named skill as Verified."
                    : "This organisation isn’t verified by PROOFSPACE, so accepting shows the credential but doesn’t change your evidence level."}
                </p>
                <div className="mt-4 flex gap-3">
                  <form action={answerCredential}>
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="answer" value="accept" />
                    <PendingButton className="rounded-full bg-volt px-5 py-2.5 text-sm font-semibold text-volt-ink">Accept</PendingButton>
                  </form>
                  <form action={answerCredential}>
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="answer" value="decline" />
                    <PendingButton className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-semibold hover:border-fg/60">Decline</PendingButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Your records">
        {rest.length ? (
          <ul className="divide-y divide-line">
            {rest.map((r) => {
              const Icon = ICON[r.method];
              const expired = r.status === "verified" && hasExpired(r.expires_at);
              return (
                <li key={r.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
                  <Icon className={`mt-0.5 size-4 shrink-0 ${r.status === "verified" && !expired ? "text-ev-verified" : "text-fg-faint"}`} aria-hidden />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">{r.title}{r.project ? ` · ${r.project.title}` : ""}{r.skill && r.method !== "human_review" ? ` · ${r.skill.name}` : ""}</p>
                    <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
                      <div><dt className="inline text-fg-faint">Method </dt><dd className="inline">{METHOD_LABEL[r.method].label}</dd></div>
                      <div><dt className="inline text-fg-faint">Issued by </dt><dd className="inline">{r.issuer_name ?? "Not decided yet"}</dd></div>
                      <div><dt className="inline text-fg-faint">Status </dt><dd className="inline">{expired ? "Expired" : STATUS[r.status]}</dd></div>
                      <div><dt className="inline text-fg-faint">{r.decided_at ? "Decided " : "Requested "}</dt><dd className="inline">{formatDate(r.decided_at ?? r.created_at)}</dd></div>
                      {r.expires_at && <div><dt className="inline text-fg-faint">Expires </dt><dd className="inline">{formatDate(r.expires_at)}</dd></div>}
                      {r.revoked_at && <div><dt className="inline text-fg-faint">Revoked </dt><dd className="inline">{formatDate(r.revoked_at)}{r.revocation_reason ? `: ${r.revocation_reason}` : ""}</dd></div>}
                    </dl>
                    {r.summary && <p className="mt-2 whitespace-pre-line text-fg-muted">{r.summary}</p>}
                    {r.evidence_ref && (
                      <a href={r.evidence_ref} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-block break-all text-xs text-volt-bright underline-offset-4 hover:underline">{r.evidence_ref}</a>
                    )}
                  </div>
                  <form action={removeRecord}>
                    <input type="hidden" name="id" value={r.id} />
                    <PendingButton className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold hover:border-fg/60">Remove</PendingButton>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="space-y-2 text-sm text-fg-muted">
            <p>No records yet. There are three ways to get one:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>check that you control a project’s GitHub repository, from the project’s page;</li>
              <li>ask for a human review of a skill’s evidence (Pro), from the skill’s page;</li>
              <li>accept a credential an organisation offers you.</li>
            </ul>
          </div>
        )}
      </Panel>
    </div>
  );
}
