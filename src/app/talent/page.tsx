import type { Metadata } from "next";
import { UsersRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = {
  title: "Explore talent",
  description: "Discover public PROOFSPACE profiles by demonstrated skill and evidence level.",
};

export default function TalentPage() {
  return (
    <>
      <PageHeader
        kicker="Explore talent"
        lines={["People, by what", "they have shown."]}
        intro="Browse public profiles by skill and by evidence level: self-reported, AI-assessed, human-reviewed or verified. Only people who choose to publish their profile appear here."
      />
      <section className="mx-auto max-w-7xl px-5 pb-32 sm:px-8">
        <EmptyState
          icon={<UsersRound className="size-7" aria-hidden />}
          title="No public profiles yet."
          body="PROOFSPACE is in early development, and we won’t fill this page with made-up people. Accounts open in the next phase, and the first profiles their owners publish will appear right here."
          actions={[
            { href: "/join", label: "Be one of the first profiles", primary: true },
            { href: "/how-it-works", label: "How profiles work" },
          ]}
          note="Public directory · opens with accounts"
        />
      </section>
    </>
  );
}
