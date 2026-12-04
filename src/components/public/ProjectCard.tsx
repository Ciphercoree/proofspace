/* eslint-disable @next/next/no-img-element -- signed storage URLs */
import Link from "next/link";
import { FolderGit2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { avatarUrl } from "@/lib/supabase/env";

export function ProjectCard({
  href,
  title,
  summary,
  technologies,
  cover,
  owner,
}: {
  href: string;
  title: string;
  summary: string | null;
  technologies: string[];
  cover: string | null;
  owner?: { username: string; display_name: string | null; avatar_path: string | null } | null;
}) {
  return (
    <Link href={href} className="glass edge group flex h-full flex-col overflow-hidden rounded-panel transition-transform duration-500 ease-out-expo hover:-translate-y-1">
      <div className="relative aspect-[16/10] overflow-hidden bg-bg-sunken">
        {cover ? (
          <img src={cover} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.04]" />
        ) : (
          <div className="dotgrid grid size-full place-items-center">
            <FolderGit2 className="size-8 text-fg-faint" aria-hidden />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold tracking-tight transition-colors group-hover:text-volt-bright">{title}</h3>
        {summary && <p className="mt-1.5 line-clamp-2 text-sm text-fg-muted">{summary}</p>}
        {technologies.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {technologies.slice(0, 4).map((t) => (
              <li key={t} className="rounded-full bg-fg/[0.06] px-2.5 py-1 font-mono text-[0.68rem] text-fg-muted">{t}</li>
            ))}
          </ul>
        )}
        {owner && (
          <p className="mt-auto flex items-center gap-2 pt-5 text-sm text-fg-muted">
            <Avatar name={owner.display_name ?? owner.username} src={avatarUrl(owner.avatar_path)} className="size-6 text-[0.6rem]" />
            {owner.display_name ?? owner.username}
          </p>
        )}
      </div>
    </Link>
  );
}
