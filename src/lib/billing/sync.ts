import type Stripe from "stripe";

/**
 * Turns a Stripe subscription into the row we store. Pure, so it can be unit
 * tested. The subject (member or organisation) comes from metadata that our
 * own server attached at checkout; the webhook signature proves it came back
 * from Stripe unchanged.
 */
export type SubscriptionRow = {
  stripe_subscription_id: string;
  stripe_customer_id: string;
  user_id: string | null;
  org_id: string | null;
  plan: "pro" | "studio";
  status: string;
  price_id: string | null;
  quantity: number;
  billing_interval: "month" | "year" | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  livemode: boolean;
  updated_at: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function subscriptionRow(
  sub: Pick<Stripe.Subscription, "id" | "customer" | "status" | "metadata" | "cancel_at_period_end" | "livemode"> & {
    items: { data: { price: { id: string; recurring?: { interval: string } | null }; quantity?: number | null; current_period_end?: number | null }[] };
  },
  planForPrice: (priceId: string) => "pro" | "studio" | null,
): SubscriptionRow | null {
  const item = sub.items.data[0];
  if (!item) return null;
  const plan = planForPrice(item.price.id);
  if (!plan) return null;
  const userId = sub.metadata?.user_id && UUID.test(sub.metadata.user_id) ? sub.metadata.user_id : null;
  const orgId = sub.metadata?.org_id && UUID.test(sub.metadata.org_id) ? sub.metadata.org_id : null;
  // Exactly one subject, and it must match the plan: Pro is for people, Studio for organisations.
  if ((userId === null) === (orgId === null)) return null;
  if ((plan === "pro" && !userId) || (plan === "studio" && !orgId)) return null;
  const interval = item.price.recurring?.interval;
  return {
    stripe_subscription_id: sub.id,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    user_id: userId,
    org_id: orgId,
    plan,
    status: sub.status,
    price_id: item.price.id,
    quantity: Math.max(1, item.quantity ?? 1),
    billing_interval: interval === "month" || interval === "year" ? interval : null,
    current_period_end: item.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
    livemode: sub.livemode,
    updated_at: new Date().toISOString(),
  };
}

export const ACTIVE_STATUSES = ["active", "trialing", "past_due"];
