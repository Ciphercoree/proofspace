import type { Metadata } from "next";
import { Info } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { PricingTable } from "@/components/sections/PricingTable";
import { billingMode, priceId } from "@/lib/billing/config";
import { plans, type Plan } from "@/lib/pricing";
import { supabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Pricing",
  description: "PROOFSPACE pricing: a genuinely useful free plan, Pro for more assessments and human review, and Employer Studio for hiring teams.",
};

/** Calls to action follow what is actually available on this deployment. */
function withCtas(mode: ReturnType<typeof billingMode>): Plan[] {
  const proOnSale = mode !== "off" && Boolean(priceId("pro", "month") && priceId("pro", "year"));
  const studioOnSale = mode !== "off" && Boolean(priceId("studio", "month") && priceId("studio", "year"));
  return plans.map((p) => {
    if (!supabaseConfigured) return p;
    if (p.id === "free") return { ...p, cta: { href: "/signup", label: "Create a free account" } };
    if (p.id === "pro" && proOnSale) return { ...p, cta: { href: "/dashboard/billing", label: "Upgrade to Pro" } };
    if (p.id === "studio") return { ...p, cta: studioOnSale ? { href: "/studio/billing", label: "Start Studio" } : { href: "/studio", label: "Set up your organisation free" } };
    return p;
  });
}

export default function PricingPage() {
  const mode = billingMode();
  return (
    <>
      <PageHeader
        kicker="Pricing"
        lines={["Free where it matters.", "Fair where it doesn’t."]}
        intro="Building a profile backed by evidence is free, and always will be. Paid plans add more assessments, human review and hiring capacity. Verification can’t be bought."
      />
      <section className="mx-auto max-w-7xl px-5 pb-32 sm:px-8">
        <p className="mb-10 flex items-start gap-3 rounded-2xl border border-warn/40 bg-warn/[0.06] p-4 text-sm text-fg-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
          {mode === "live" ? (
            <span>Prices in US dollars. Taxes may apply at checkout. Cancel any time; you keep paid features until the end of the period.</span>
          ) : mode === "test" ? (
            <span>
              <strong className="text-fg">Test mode.</strong> Checkout runs in Stripe’s test environment, so no real payment can be taken. Prices may change before launch.
            </span>
          ) : (
            <span>
              <strong className="text-fg">Planned launch pricing.</strong> Paid plans aren’t on sale yet. Prices may change before launch, and nothing is charged until they are.
            </span>
          )}
        </p>
        <PricingTable plans={withCtas(mode)} />
      </section>
    </>
  );
}
