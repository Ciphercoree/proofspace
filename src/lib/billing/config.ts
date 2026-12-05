import "server-only";

/**
 * Billing is off unless Stripe keys are set. Test-mode keys (sk_test_…) work
 * out of the box. A live key is refused unless STRIPE_ALLOW_LIVE=true is set
 * on purpose, so real money can't move by accident.
 */
export type BillingMode = "off" | "test" | "live";

export function billingMode(): BillingMode {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!key || !process.env.STRIPE_WEBHOOK_SECRET) return "off";
  if (key.startsWith("sk_test_") || key.startsWith("rk_test_")) return "test";
  if ((key.startsWith("sk_live_") || key.startsWith("rk_live_")) && process.env.STRIPE_ALLOW_LIVE === "true") return "live";
  return "off";
}

export type PaidPlan = "pro" | "studio";
export type Interval = "month" | "year";

export const PRICE_ENV: Record<PaidPlan, Record<Interval, string>> = {
  pro: { month: "STRIPE_PRICE_PRO_MONTHLY", year: "STRIPE_PRICE_PRO_YEARLY" },
  studio: { month: "STRIPE_PRICE_STUDIO_MONTHLY", year: "STRIPE_PRICE_STUDIO_YEARLY" },
};

export function priceId(plan: PaidPlan, interval: Interval): string | null {
  const v = process.env[PRICE_ENV[plan][interval]];
  return v && /^price_[A-Za-z0-9]+$/.test(v) ? v : null;
}

/** Which plan a Stripe price belongs to, judged only by our own configured price ids. */
export function planForPrice(id: string | null | undefined): PaidPlan | null {
  if (!id) return null;
  for (const plan of ["pro", "studio"] as const) {
    if (priceId(plan, "month") === id || priceId(plan, "year") === id) return plan;
  }
  return null;
}
