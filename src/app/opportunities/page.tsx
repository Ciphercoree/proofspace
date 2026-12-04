import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = {
  title: "Opportunities",
  description: "Internships, roles, freelance work, challenges and collaborations, matched to demonstrated skill.",
};

const KINDS = ["Internships", "Full-time roles", "Freelance projects", "Open-source contributions", "Hackathons", "Competitions", "Mentorship", "Collaborations", "Sponsored challenges"];

export default function OpportunitiesPage() {
  return (
    <>
      <PageHeader
        kicker="Opportunities"
        lines={["Work that fits", "what you can do."]}
        intro="Opportunities are published directly by the organisations offering them. We don’t scrape or republish listings from other sites."
      >
        <ul className="mt-10 flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <li key={k} className="rounded-full border border-line px-3.5 py-1.5 text-sm text-fg-muted">{k}</li>
          ))}
        </ul>
      </PageHeader>
      <section className="mx-auto max-w-7xl px-5 pb-32 sm:px-8">
        <EmptyState
          icon={<Compass className="size-7" aria-hidden />}
          title="No opportunities listed yet."
          body="Employer Studio is in development. If your organisation wants to publish the first opportunities, with explainable skill matching built in, we’d like to hear from you."
          actions={[
            { href: "/contact?topic=employer", label: "Publish an opportunity", primary: true },
            { href: "/join", label: "Get notified as a candidate" },
          ]}
          note="Marketplace · opens with Employer Studio"
        />
      </section>
    </>
  );
}
