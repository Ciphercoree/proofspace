import type { Metadata } from "next";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { ProCheckoutForm } from "@/components/billing/CheckoutForms";
import { SubscriptionSummary } from "@/components/billing/SubscriptionSummary";
import { requireMember } from "@/lib/auth/dal";
import { billingMode, priceId } from "@/lib/billing/config";
import { ACTIVE_STATUSES } from "@/lib/billing/sync";
import type { Subscription } from "@/lib/db/types";
import { MEMBER_PLANS, asMemberPlan, startOfMonthUtc } from "@/lib/plans";
import { planPrice, plans } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Plan" };

export default function BillingPage(props: PageProps<"/dashboard/billing">) {
  return (
    <>
      <DashHeader title="Plan" intro="Building a profile backed by evidence is free. Pro adds more AI assessments and human review." />
      <Suspense fallback={<DashSkeleton />}>
        <Body searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/dashboard/billing">["searchParams"] }) {
  const { user } = await requireMember("/dashboard/billing");
  const db = await createClient();
  const [sp, { data: planRow }, { data: subs }, { count: assessments }, { count: reviews }] = await Promise.all([
    searchParams,
    db.rpc("my_plan"),
    db.from("subscriptions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
    db.from("assessments").select("id", { count: "exact", head: true }).eq("user_id", user.id).neq("status", "failed").gte("created_at", startOfMonthUtc()),
    db.from("verifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("method", "human_review").gte("created_at", startOfMonthUtc()),
  ]);
  const plan = asMemberPlan(planRow);
  const limits = MEMBER_PLANS[plan];
  const current = ((subs ?? []) as Subscription[]).find((s) => (ACTIVE_STATUSES as readonly string[]).includes(s.status)) ?? null;
  const mode = billingMode();
  const onSale = mode !== "off" && Boolean(priceId("pro", "month") && priceId("pro", "year"));
  const pro = plans.find((p) => p.id === "pro")!;

  return (
    <div className="grid gap-6">
      {sp.checkout === "success" && (
        <p role="status" className="rounded-2xl border border-volt/40 bg-volt/[0.08] p-4 text-sm">
          Thanks. Stripe is confirming the payment; your plan updates here as soon as it does, usually within a few seconds. Refresh if it hasn’t yet.
        </p>
      )}
      {sp.checkout === "cancelled" && <p role="status" className="rounded-2xl border border-line p-4 text-sm text-fg-muted">Checkout cancelled. Nothing was charged.</p>}

      <Panel title={`Your plan: ${limits.label}`}>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-fg-faint">AI assessments this month</dt>
            <dd className="mt-1 font-semibold">{assessments ?? 0} of {limits.assessmentsPerMonth}</dd>
          </div>
          <div>
            <dt className="text-fg-faint">Human reviews this month</dt>
            <dd className="mt-1 font-semibold">{limits.humanReviewsPerMonth ? `${reviews ?? 0} of ${limits.humanReviewsPerMonth}` : "Not included"}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-fg-faint">Allowances reset on the 1st of each month (UTC).</p>
        {current && <div className="mt-6 border-t border-line pt-6"><SubscriptionSummary sub={current} portalFor="member" /></div>}
      </Panel>

      {!current && (
        <Panel title="Pro">
          <ul className="mb-6 grid gap-2 text-sm">
            {pro.features.map((f) => (
              <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-volt-bright" aria-hidden />{f}</li>
            ))}
          </ul>
          {onSale ? (
            <>
              {mode === "test" && (
                <p className="mb-4 rounded-xl border border-warn/40 px-4 py-3 text-xs text-warn">
                  Test mode: this site uses Stripe’s test environment. No real payment is taken; use one of Stripe’s published test cards.
                </p>
              )}
              <ProCheckoutForm {...planPrice("pro")} />
            </>
          ) : (
            <p className="text-sm text-fg-muted">Paid plans aren’t on sale yet. Everything on Free keeps working, and nothing you build depends on upgrading.</p>
          )}
        </Panel>
      )}
    </div>
  );
}
