import type { Metadata } from "next";
import { Suspense } from "react";
import { FolderGit2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ProjectCard } from "@/components/public/ProjectCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { listPublicProjects } from "@/lib/data/public";
import { supabaseConfigured } from "@/lib/supabase/env";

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
        <Suspense fallback={<div className="h-80 animate-pulse rounded-panel bg-fg/[0.03]" />}>
          <ProjectList />
        </Suspense>
      </section>
    </>
  );
}

async function ProjectList() {
  const projects = await listPublicProjects();
  if (!projects.length) {
    return (
      <EmptyState
        icon={<FolderGit2 className="size-7" aria-hidden />}
        title="No published projects yet."
        body="Projects appear here when their owners publish them, newest first. Nothing on this page is staged."
        actions={
          supabaseConfigured
            ? [
                { href: "/signup", label: "Publish your first project", primary: true },
                { href: "/#graph-title", label: "See an example skill graph" },
              ]
            : [
                { href: "/join", label: "Get early access", primary: true },
                { href: "/#graph-title", label: "See an example skill graph" },
              ]
        }
        note="Project gallery · real projects only"
      />
    );
  }
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((p) => (
        <li key={p.id}>
          <ProjectCard href={`/u/${p.owner!.username}/${p.slug}`} title={p.title} summary={p.summary} technologies={p.technologies} cover={p.cover_url} owner={p.owner} />
        </li>
      ))}
    </ul>
  );
}
