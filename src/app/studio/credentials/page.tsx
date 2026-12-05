import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { revokeCredential, withdrawOffer } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { CredentialForm } from "@/components/studio/CredentialForm";
import { PendingButton } from "@/components/ui/PendingButton";
import { getSkillCatalog } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/server";
import { needOrg } from "@/lib/studio-ui";
import { hasExpired } from "@/lib/verification/labels";
import type { VerificationStatus } from "@/lib/db/types";

export const metadata: Metadata = { title: "Credentials" };

type Issued = {
  id: string; user_id: string; username: string; display_name: string | null; title: string; summary: string | null; skill_name: string | null;
  status: VerificationStatus; evidence_ref: string | null; created_at: string; decided_at: string | null; expires_at: string | null;
  revoked_at: string | null; revocation_reason: string | null; issued_by: string | null;
};

const STATUS: Record<VerificationStatus, string> = { pending: "Offered", verified: "Accepted", rejected: "Declined", revoked: "Revoked" };

export default function CredentialsPage() {
  return (
    <>
      <DashHeader
        title="Credentials"
        intro="Confirm something your organisation actually checked: a completed programme, an assessment you ran, work done with you. The person must accept before it shows."
      />
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  const { org } = await needOrg("/studio/credentials");
  const db = await createClient();
  const [{ data }, catalog] = await Promise.all([db.rpc("issued_credentials", { o: org.id }), getSkillCatalog()]);
  const issued = (data ?? []) as Issued[];

  return (
    <div className="grid gap-6">
      <Panel title="Offer a credential">
        <div className="mb-5 rounded-xl border border-line px-4 py-3 text-sm text-fg-muted">
          {org.verified_at ? (
            <>PROOFSPACE has verified {org.name}’s identity, so an accepted credential that names a skill marks that skill as <strong className="text-fg">Verified</strong> on the person’s profile.</>
          ) : (
            <>
              Your organisation isn’t verified by PROOFSPACE yet. Accepted credentials still appear on the person’s profile under {org.name}’s name, but they don’t
              change a skill’s evidence level. <Link href="/studio/organization" className="text-volt-bright underline-offset-4 hover:underline">About verification</Link>
            </>
          )}
        </div>
        <CredentialForm skills={catalog.skills.map((s) => ({ id: s.id, name: s.name }))} />
      </Panel>

      <Panel title={`Issued (${issued.length})`}>
        {issued.length ? (
          <ul className="divide-y divide-line">
            {issued.map((c) => {
              const expired = hasExpired(c.expires_at);
              return (
                <li key={c.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{c.title}</p>
                      <p className="text-sm text-fg-muted">
                        {c.display_name ?? `@${c.username}`} <span className="text-fg-faint">@{c.username}</span>
                        {c.skill_name ? ` · ${c.skill_name}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-fg-faint">
                        {STATUS[c.status]}{expired && c.status === "verified" ? " · expired" : ""} · offered {formatDate(c.created_at)}
                        {c.issued_by ? ` by ${c.issued_by}` : ""}
                        {c.expires_at ? ` · expires ${formatDate(c.expires_at)}` : ""}
                        {c.revoked_at ? ` · revoked ${formatDate(c.revoked_at)}${c.revocation_reason ? `: ${c.revocation_reason}` : ""}` : ""}
                      </p>
                    </div>
                    {c.status === "pending" && (
                      <form action={withdrawOffer}>
                        <input type="hidden" name="id" value={c.id} />
                        <PendingButton className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold hover:border-fg/60">Withdraw offer</PendingButton>
                      </form>
                    )}
                  </div>
                  {c.status === "verified" && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-fg-muted hover:text-fg">Revoke…</summary>
                      <form action={revokeCredential} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="username" value={c.username} />
                        <label className="flex-1 text-sm">
                          <span className="mb-2 block">Reason (recorded, and shown to the person)</span>
                          <input name="reason" required minLength={3} maxLength={500} className="field" />
                        </label>
                        <PendingButton className="rounded-full border border-danger/50 px-5 py-3 text-sm font-semibold text-danger hover:bg-danger/10">Revoke credential</PendingButton>
                      </form>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">Nothing issued yet.</p>
        )}
      </Panel>
    </div>
  );
}
