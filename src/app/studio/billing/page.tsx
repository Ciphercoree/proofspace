import type { Metadata } from "next";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { StudioCheckoutForm } from "@/components/billing/CheckoutForms";
import { SubscriptionSummary } from "@/components/billing/SubscriptionSummary";
import { billingMode, priceId } from "@/lib/billing/config";
import { ACTIVE_STATUSES } from "@/lib/billing/sync";
import { getSeatLimit, getTeam } from "@/lib/data/studio";
import type { Subscription } from "@/lib/db/types";
import { PLAN_LIMITS } from "@/lib/opportunities";
import { planPrice, plans } from "@/lib/pricing";
import { needOrg } from "@/lib/studio-ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Plan and seats" };

export default function StudioBillingPage(props: PageProps<"/studio/billing">) {
  return (
    <>
      <DashHeader title="Plan and seats" intro="Early access is free: 5 seats and 3 open opportunities. Studio removes the listing cap and lets you choose your seats." />
      <Suspense fallback={<DashSkeleton />}>
        <Body searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/studio/billing">["searchParams"] }) {
  const { org, isOwner } = await needOrg("/studio/billing");
  const db = await createClient();
  const [sp, team, seats, { data: subs }] = await Promise.all([
    searchParams,
    getTeam(org.id),
    getSeatLimit(org),
    db.from("subscriptions").select("*").eq("org_id", org.id).order("created_at", { ascending: false }).limit(5),
  ]);
  const used = team.filter((t) => t.role !== "invited").length;
  const current = ((subs ?? []) as Subscription[]).find((s) => (ACTIVE_STATUSES as readonly string[]).includes(s.status)) ?? null;
  const mode = billingMode();
  const onSale = mode !== "off" && Boolean(priceId("studio", "month") && priceId("studio", "year"));
  const limits = PLAN_LIMITS[org.plan];
  const studio = plans.find((p) => p.id === "studio")!;

  return (
    <div className="grid gap-6">
      {sp.checkout === "success" && (
        <p role="status" className="rounded-2xl border border-volt/40 bg-volt/[0.08] p-4 text-sm">
          Thanks. Stripe is confirming the payment; the plan updates here as soon as it does. Refresh if it hasn’t yet.
        </p>
      )}
      {sp.checkout === "cancelled" && <p role="status" className="rounded-2xl border border-line p-4 text-sm text-fg-muted">Checkout cancelled. Nothing was charged.</p>}

      <Panel title={`Current plan: ${limits.label}`}>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-fg-faint">Seats</dt><dd className="mt-1 font-semibold">{used} used{seats ? ` of ${seats}` : ""}</dd></div>
          <div><dt className="text-fg-faint">Open opportunities</dt><dd className="mt-1 font-semibold">{limits.openOpportunities === null ? "No cap" : `Up to ${limits.openOpportunities}`}</dd></div>
        </dl>
        {current && (
          <div className="mt-6 border-t border-line pt-6">
            {isOwner ? <SubscriptionSummary sub={current} portalFor="org" seatsLabel /> : <p className="text-sm text-fg-muted">Your organisation is on Studio. Only owners can manage billing.</p>}
          </div>
        )}
      </Panel>

      {!current && (
        <Panel title="Studio">
          <ul className="mb-6 grid gap-2 text-sm">
            {studio.features.map((f) => (
              <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-volt-bright" aria-hidden />{f}</li>
            ))}
          </ul>
          {!onSale ? (
            <p className="text-sm text-fg-muted">Studio isn’t on sale yet. Early access keeps working as it does now.</p>
          ) : !isOwner ? (
            <p className="text-sm text-fg-muted">Ask an owner of {org.name} to upgrade.</p>
          ) : (
            <>
              {mode === "test" && (
                <p className="mb-4 rounded-xl border border-warn/40 px-4 py-3 text-xs text-warn">
                  Test mode: this site uses Stripe’s test environment. No real payment is taken; use one of Stripe’s published test cards.
                </p>
              )}
              <StudioCheckoutForm {...planPrice("studio")} minSeats={used} />
            </>
          )}
        </Panel>
      )}
    </div>
  );
}
