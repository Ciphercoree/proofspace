import type { Metadata } from "next";
import { Info } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { PricingTable } from "@/components/sections/PricingTable";

export const metadata: Metadata = {
  title: "Pricing",
  description: "PROOFSPACE pricing: a genuinely useful free plan, Pro for active growth, and Employer Studio for hiring teams.",
};

export default function PricingPage() {
  return (
    <>
      <PageHeader
        kicker="Pricing"
        lines={["Free where it matters.", "Fair where it doesn’t."]}
        intro="Building a profile backed by evidence is free, and always will be. Paid plans add more assessments, human review and hiring tools."
      />
      <section className="mx-auto max-w-7xl px-5 pb-32 sm:px-8">
        <p className="mb-10 flex items-start gap-3 rounded-2xl border border-warn/40 bg-warn/[0.06] p-4 text-sm text-fg-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
          <span>
            <strong className="text-fg">Planned launch pricing.</strong> PROOFSPACE is in development and nothing is on sale yet.
            Prices may change before launch. Early-access members will be told before anything is charged.
          </span>
        </p>
        <PricingTable />
      </section>
    </>
  );
}
