import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { setOrgVerification } from "../actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { PendingButton } from "@/components/ui/PendingButton";
import { requireAdmin } from "@/lib/auth/admin";
import type { Organization } from "@/lib/db/types";
import { ORG_VERIFY_METHOD } from "@/lib/verification/labels";

export const metadata: Metadata = { title: "Organisations" };

export default function OrganizationsPage() {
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
        title="Organisations"
        intro="Verify an organisation only after actually checking who it is. Verification confirms identity, and makes its accepted credentials count as Verified on members’ skills."
      />
      <Body />
    </>
  );
}

async function Body() {
  const { admin } = await requireAdmin();
  const { data } = await admin.from("organizations").select("*").order("verified_at", { ascending: true, nullsFirst: true }).order("created_at", { ascending: false }).limit(200);
  const orgs = (data ?? []) as Organization[];
  return (
    <ul className="grid gap-4">
      {orgs.map((o) => (
        <li key={o.id} className="glass edge rounded-panel p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="font-semibold">
              <Link href={`/orgs/${o.slug}`} target="_blank" className="hover:text-volt-bright">{o.name}</Link>
              {o.website && <span className="ml-2 text-sm font-normal text-fg-faint">{o.website}</span>}
            </p>
            <p className="text-xs text-fg-faint">Created {formatDate(o.created_at)}</p>
          </div>
          {o.verified_at ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-ev-verified">
                Verified {formatDate(o.verified_at)}{o.verification_method ? `: ${ORG_VERIFY_METHOD[o.verification_method]}` : ""}
                {o.verification_note && <span className="block text-xs text-fg-muted">{o.verification_note}</span>}
              </p>
              <form action={setOrgVerification}>
                <input type="hidden" name="id" value={o.id} />
                <input type="hidden" name="clear" value="1" />
                <PendingButton className="rounded-full border border-danger/50 px-4 py-2 text-xs font-semibold text-danger hover:bg-danger/10">Remove verification</PendingButton>
              </form>
            </div>
          ) : (
            <form action={setOrgVerification} className="mt-3 grid gap-2 sm:grid-cols-[14rem_1fr_auto] sm:items-center">
              <input type="hidden" name="id" value={o.id} />
              <select name="method" required defaultValue="" className="field !py-2.5 text-sm">
                <option value="" disabled>How was it checked?</option>
                {Object.entries(ORG_VERIFY_METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input name="note" maxLength={500} placeholder="Public note, shown on their page (e.g. which register)" className="field !py-2.5 text-sm" />
              <PendingButton className="rounded-full bg-volt-fill px-4 py-2.5 text-xs font-semibold text-volt-ink">Mark verified</PendingButton>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
