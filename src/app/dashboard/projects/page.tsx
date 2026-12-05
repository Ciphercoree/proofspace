import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FolderGit2, Plus } from "lucide-react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, StatusPill } from "@/components/dashboard/Panel";
import { EmptyState } from "@/components/ui/EmptyState";
import { getMyProjects } from "@/lib/data/me";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage(props: PageProps<"/dashboard/projects">) {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <List searchParams={props.searchParams} />
    </Suspense>
  );
}

async function List({ searchParams }: { searchParams: PageProps<"/dashboard/projects">["searchParams"] }) {
  const [projects, sp] = await Promise.all([getMyProjects(), searchParams]);
  return (
    <>
      {sp.deleted && <p role="status" className="mb-6 rounded-2xl border border-line bg-fg/[0.04] p-4 text-sm">Project deleted.</p>}
      <DashHeader title="Projects" intro="Your proof of work. Drafts are only visible to you; published projects appear on your public profile when it’s public.">
        <Link href="/dashboard/projects/new" className="inline-flex items-center gap-2 rounded-full bg-volt-fill px-5 py-3 text-sm font-semibold text-volt-ink">
          <Plus className="size-4" aria-hidden /> New project
        </Link>
      </DashHeader>
      {projects.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/projects/${p.id}`} className="glass edge group flex h-full flex-col rounded-panel p-6 transition-colors hover:bg-bg-raised">
                <div className="flex items-start justify-between gap-3">
                  <FolderGit2 className="size-5 text-fg-faint transition-colors group-hover:text-volt-bright" aria-hidden />
                  <StatusPill status={p.status} />
                </div>
                <h2 className="mt-6 text-xl font-bold tracking-tight">{p.title}</h2>
                {p.summary && <p className="mt-2 line-clamp-2 text-sm text-fg-muted">{p.summary}</p>}
                <p className="mt-auto pt-6 font-mono text-xs text-fg-faint">
                  {p.skill_count} linked skills · {p.asset_count} files · updated {new Date(p.updated_at).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<FolderGit2 className="size-7" aria-hidden />}
          title="No projects yet."
          body="A project is anything you built, designed, wrote or shipped. Unfinished work counts too, if you’re honest about where it stands."
          actions={[{ href: "/dashboard/projects/new", label: "Create your first project", primary: true }]}
        />
      )}
    </>
  );
}
