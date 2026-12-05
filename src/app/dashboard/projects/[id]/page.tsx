import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { deleteProject, setProjectStatus } from "../actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { Panel, StatusPill } from "@/components/dashboard/Panel";
import { AssetManager } from "@/components/projects/AssetManager";
import { Collaborators } from "@/components/projects/Collaborators";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { requireMember } from "@/lib/auth/dal";
import { getSkillCatalog } from "@/lib/data/catalog";
import { getMyProject } from "@/lib/data/me";
import { RepoCheckPanel } from "@/components/verification/RepoCheckPanel";
import { createClient } from "@/lib/supabase/server";
import type { Verification } from "@/lib/db/types";

export const metadata: Metadata = { title: "Edit project" };

export default function EditProjectPage(props: PageProps<"/dashboard/projects/[id]">) {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Editor params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Editor({
  params,
  searchParams,
}: {
  params: PageProps<"/dashboard/projects/[id]">["params"];
  searchParams: PageProps<"/dashboard/projects/[id]">["searchParams"];
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { profile } = await requireMember(`/dashboard/projects/${id}`);
  const db = await createClient();
  const [data, catalog, sp, checks] = await Promise.all([
    getMyProject(id),
    getSkillCatalog(),
    searchParams,
    db.from("verifications").select("*").eq("project_id", id).eq("method", "github_repo").order("created_at", { ascending: false }).limit(5),
  ]);
  if (!data) notFound();
  const { project, skills, assets, collaborators } = data;
  const publicUrl = profile.username ? `/u/${profile.username}/${project.slug}` : null;
  const live = project.status === "published" && profile.visibility === "public";

  return (
    <>
      <Link href="/dashboard/projects" className="mb-6 inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> All projects
      </Link>
      {sp.created && (
        <p role="status" className="mb-6 rounded-2xl border border-volt/40 bg-volt/[0.08] p-4 text-sm">
          Project created as a draft. Add screenshots or documents below, then publish it when you’re ready.
        </p>
      )}

      <div className="mb-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <StatusPill status={project.status} />
            {live && publicUrl && (
              <Link href={publicUrl} className="inline-flex items-center gap-1 text-sm text-volt-bright underline-offset-4 hover:underline">
                View public page <ExternalLink className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
          <h1 className="mt-3 truncate text-4xl font-bold tracking-tight sm:text-5xl">{project.title}</h1>
          {project.status === "published" && profile.visibility !== "public" && (
            <p className="mt-3 text-sm text-warn">Published, but your profile is private, so nobody else can see it yet. <Link href="/dashboard/profile" className="underline underline-offset-2">Change visibility</Link></p>
          )}
        </div>
        <form action={setProjectStatus}>
          <input type="hidden" name="id" value={project.id} />
          <input type="hidden" name="status" value={project.status === "published" ? "draft" : "published"} />
          <button
            type="submit"
            className={`rounded-full px-5 py-3 text-sm font-semibold ${project.status === "published" ? "border border-line-strong hover:border-fg/60" : "bg-volt text-volt-ink"}`}
          >
            {project.status === "published" ? "Unpublish" : "Publish project"}
          </button>
        </form>
      </div>

      <div className="space-y-6">
        <Panel title="Details">
          <ProjectForm catalog={catalog} project={project} skillIds={skills.map((s) => s.id)} />
        </Panel>
        <RepoCheckPanel projectId={project.id} repoUrl={project.repo_url} records={(checks.data ?? []) as Verification[]} result={typeof sp.verify === "string" ? sp.verify : undefined} />
        <Panel title="Images and documents">
          <AssetManager projectId={project.id} assets={assets} coverPath={project.cover_path} />
        </Panel>
        <Panel title="Collaborators">
          <Collaborators projectId={project.id} collaborators={collaborators} />
        </Panel>
        <section className="rounded-panel border border-danger/30 p-6">
          <h2 className="text-lg font-bold">Delete project</h2>
          <p className="mt-2 text-sm text-fg-muted">This permanently removes the project, its files and its links to skills. It can’t be undone.</p>
          <form action={deleteProject} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
            <input type="hidden" name="id" value={project.id} />
            <div className="flex-1">
              <label htmlFor="confirm-delete" className="mb-2 block text-sm">
                Type <strong>delete</strong> to confirm
              </label>
              <input id="confirm-delete" name="confirm" className="field" autoComplete="off" aria-invalid={sp.error === "confirm"} />
              {sp.error === "confirm" && <p className="mt-1.5 text-xs text-danger">Type “delete” exactly to confirm.</p>}
            </div>
            <button type="submit" className="rounded-full border border-danger/50 px-5 py-3 text-sm font-semibold text-danger hover:bg-danger/10">
              Delete project
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
