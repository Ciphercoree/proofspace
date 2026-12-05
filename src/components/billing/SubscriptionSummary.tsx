import { openBillingPortal } from "@/lib/billing/actions";
import { PendingButton } from "@/components/ui/PendingButton";
import type { Subscription } from "@/lib/db/types";

const STATUS: Record<string, string> = {
  active: "Active",
  trialing: "Trial",
  past_due: "Payment failed: update your card in the portal",
  canceled: "Cancelled",
  unpaid: "Unpaid",
  incomplete: "Waiting for payment",
  incomplete_expired: "Checkout expired",
  paused: "Paused",
};

const fmt = (d: string) => new Date(d).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });

export function SubscriptionSummary({ sub, portalFor, seatsLabel }: { sub: Subscription; portalFor: "member" | "org"; seatsLabel?: boolean }) {
  return (
    <div className="grid gap-4">
      <dl className="grid gap-4 text-sm sm:grid-cols-3">
        <div><dt className="text-fg-faint">Status</dt><dd className="mt-1 font-semibold">{STATUS[sub.status] ?? sub.status}</dd></div>
        <div><dt className="text-fg-faint">Billing</dt><dd className="mt-1 font-semibold">{sub.billing_interval === "year" ? "Yearly" : "Monthly"}{seatsLabel ? ` · ${sub.quantity} seat${sub.quantity === 1 ? "" : "s"}` : ""}</dd></div>
        {sub.current_period_end && (
          <div>
            <dt className="text-fg-faint">{sub.cancel_at_period_end ? "Ends" : "Renews"}</dt>
            <dd className="mt-1 font-semibold">{fmt(sub.current_period_end)}</dd>
          </div>
        )}
      </dl>
      {!sub.livemode && <p className="text-xs text-warn">This is a Stripe test-mode subscription. No real money was charged.</p>}
      <form action={openBillingPortal}>
        <input type="hidden" name="for" value={portalFor} />
        <PendingButton pendingLabel="Opening…" className="rounded-full border border-line-strong px-5 py-3 text-sm font-semibold hover:border-fg/60">
          Manage billing, invoices and cancellation
        </PendingButton>
      </form>
    </div>
  );
}
