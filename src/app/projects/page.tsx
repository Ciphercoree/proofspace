import type { Metadata } from "next";
import { FolderGit2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = {
  title: "Explore projects",
  description: "Public proof of work: projects with their code, demos, write-ups and assessments.",
};

export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        kicker="Explore projects"
        lines={["Proof of work,", "in the open."]}
        intro="Every project links to the skills it demonstrates, with its code, demo, write-up and any assessments. Owners control what is public."
      />
      <section className="mx-auto max-w-7xl px-5 pb-32 sm:px-8">
        <EmptyState
          icon={<FolderGit2 className="size-7" aria-hidden />}
          title="The first projects are still being built."
          body="Projects appear here when their owners publish them. The project system (create, edit, attach evidence, link skills and collaborators) ships with accounts."
          actions={[
            { href: "/join", label: "Get early access", primary: true },
            { href: "/#graph-title", label: "See an example skill graph" },
          ]}
          note="Project gallery · opens with accounts"
        />
      </section>
    </>
  );
}
