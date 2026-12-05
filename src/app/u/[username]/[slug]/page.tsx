/* eslint-disable @next/next/no-img-element -- signed storage URLs */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink, FileText, GitBranch, PlayCircle } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { getPublicProject, getPublicVerifications } from "@/lib/data/public";
import { ProjectCommunity } from "@/components/community/ProjectCommunity";
import { VerificationList } from "@/components/verification/VerificationList";
import { avatarUrl } from "@/lib/supabase/env";
import { formatBytes } from "@/lib/uploads";

export async function generateMetadata({ params }: PageProps<"/u/[username]/[slug]">): Promise<Metadata> {
  const { username, slug } = await params;
  const data = await getPublicProject(username, slug);
  if (!data) return { title: "Project not found", robots: { index: false } };
  return { title: data.project.title, description: data.project.summary ?? undefined };
}

export default function PublicProjectPage(props: PageProps<"/u/[username]/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[70svh] max-w-5xl animate-pulse px-5 pt-40" />}>
      <ProjectView params={props.params} />
    </Suspense>
  );
}

const fmtMonth = (d: string | null) => (d ? new Date(d).toLocaleDateString("en", { month: "short", year: "numeric" }) : null);

async function ProjectView({ params }: { params: PageProps<"/u/[username]/[slug]">["params"] }) {
  const { username, slug } = await params;
  if (!/^[a-z0-9_-]{3,30}$/i.test(username) || !/^[a-z0-9-]{1,80}$/.test(slug)) notFound();
  const data = await getPublicProject(username, slug);
  if (!data) notFound();
  const { owner, project: pr, skills, assets, collaborators } = data;
  const records = (await getPublicVerifications(owner.id)).filter((v) => v.project_id === pr.id);
  const ownerName = owner.display_name ?? owner.username ?? "Member";
  const images = assets.filter((a) => a.kind === "image" && a.url && a.storage_path !== pr.cover_path);
  const docs = assets.filter((a) => a.kind === "document" && a.url);
  const period = [fmtMonth(pr.started_on), pr.completed_on ? fmtMonth(pr.completed_on) : pr.started_on ? "ongoing" : null].filter(Boolean).join(" – ");
  const links = [
    pr.repo_url && { href: pr.repo_url, label: "Repository", icon: GitBranch },
    pr.demo_url && { href: pr.demo_url, label: "Live demo", icon: ExternalLink },
    pr.video_url && { href: pr.video_url, label: "Video", icon: PlayCircle },
  ].filter(Boolean) as { href: string; label: string; icon: typeof GitBranch }[];

  return (
    <article className="mx-auto max-w-5xl px-5 pb-28 pt-32 sm:px-8">
      <Link href={`/u/${owner.username}`} className="inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> {ownerName}’s profile
      </Link>

      <header className="mt-8">
        <h1 className="text-[clamp(2.4rem,6vw,5rem)] font-bold leading-[0.95] tracking-[-0.04em]">{pr.title}</h1>
        {pr.summary && <p className="mt-5 max-w-3xl text-xl text-fg-muted">{pr.summary}</p>}
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-fg-muted">
          <Link href={`/u/${owner.username}`} className="flex items-center gap-2 hover:text-fg">
            <Avatar name={ownerName} src={avatarUrl(owner.avatar_path)} className="size-7 text-[0.65rem]" /> {ownerName}
          </Link>
          {pr.my_role && <span>{pr.my_role}</span>}
          {period && <span className="font-mono text-xs">{period}</span>}
        </div>
        {links.length > 0 && (
          <ul className="mt-8 flex flex-wrap gap-2">
            {links.map(({ href, label, icon: Icon }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="nofollow noopener noreferrer ugc" className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2.5 text-sm font-semibold hover:border-fg/60">
                  <Icon className="size-4" aria-hidden /> {label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      {pr.cover_url && (
        <img src={pr.cover_url} alt={`${pr.title} cover`} className="mt-12 aspect-video w-full rounded-panel border border-line object-cover" />
      )}

      <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_17rem]">
        <div>
          {pr.description ? (
            pr.description.split(/\n{2,}/).map((para, i) => (
              <p key={i} className="mt-5 whitespace-pre-line text-lg leading-relaxed text-fg-muted first:mt-0">{para}</p>
            ))
          ) : (
            <p className="text-fg-faint">No write-up yet.</p>
          )}

          {images.length > 0 && (
            <ul className="mt-14 grid gap-4 sm:grid-cols-2">
              {images.map((a) => (
                <li key={a.id}>
                  <a href={a.url!} target="_blank" rel="noopener">
                    <img src={a.url!} alt={a.caption ?? a.file_name} loading="lazy" className="w-full rounded-2xl border border-line" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="space-y-8">
          {skills.length > 0 && (
            <section>
              <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Skills demonstrated</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {skills.map((s) => (
                  <li key={s.id} className="rounded-full border border-line px-3 py-1.5 text-sm">{s.name}</li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-fg-faint">Linked by the author. Not yet assessed.</p>
            </section>
          )}
          {pr.technologies.length > 0 && (
            <section>
              <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Built with</h2>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {pr.technologies.map((t) => (
                  <li key={t} className="rounded-full bg-fg/[0.06] px-2.5 py-1 font-mono text-xs text-fg-muted">{t}</li>
                ))}
              </ul>
            </section>
          )}
          {collaborators.length > 0 && (
            <section>
              <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Collaborators</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {collaborators.map((c) => (
                  <li key={c.user_id}>
                    <Link href={`/u/${c.username}`} className="hover:text-volt-bright">{c.display_name ?? c.username}</Link>
                    {c.role && <span className="text-fg-faint"> · {c.role}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {docs.length > 0 && (
            <section>
              <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-fg-faint">Documents</h2>
              <ul className="mt-3 space-y-2">
                {docs.map((d) => (
                  <li key={d.id}>
                    <a href={d.url!} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-sm hover:border-line-strong">
                      <FileText className="size-4 shrink-0 text-fg-faint" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{d.file_name}</span>
                      <span className="text-xs text-fg-faint">{formatBytes(d.size_bytes)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {records.length > 0 && (
        <section className="mt-16" aria-labelledby="verification-h">
          <h2 id="verification-h" className="text-2xl font-bold tracking-tight">Verification</h2>
          <div className="mt-6"><VerificationList records={records} username={owner.username ?? ""} showProject={false} /></div>
        </section>
      )}

      <Suspense fallback={<div className="mt-20 h-40 animate-pulse rounded-panel bg-fg/[0.04]" aria-hidden />}>
        <ProjectCommunity projectId={pr.id} ownerId={owner.id} allowComments={pr.allow_comments !== false} ownerUsername={owner.username ?? ""} />
      </Suspense>
    </article>
  );
}
