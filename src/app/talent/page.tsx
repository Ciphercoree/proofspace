import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BriefcaseBusiness, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { listPublicProfiles } from "@/lib/data/public";
import { EVIDENCE_LEVELS, evidence } from "@/lib/evidence";
import { avatarUrl, supabaseConfigured } from "@/lib/supabase/env";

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
        <Suspense fallback={<div className="h-80 animate-pulse rounded-panel bg-fg/[0.03]" />}>
          <TalentList />
        </Suspense>
      </section>
    </>
  );
}

async function TalentList() {
  const people = await listPublicProfiles();
  if (!people.length) {
    return (
      <EmptyState
        icon={<UsersRound className="size-7" aria-hidden />}
        title="No public profiles yet."
        body="We won’t fill this page with made-up people. When members publish their profiles, they appear here, newest first."
        actions={
          supabaseConfigured
            ? [
                { href: "/signup", label: "Create your profile", primary: true },
                { href: "/how-it-works", label: "How profiles work" },
              ]
            : [
                { href: "/join", label: "Get early access", primary: true },
                { href: "/how-it-works", label: "How profiles work" },
              ]
        }
        note="Public directory · real profiles only"
      />
    );
  }
  return (
    <>
      <ul className="mb-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-fg-muted" aria-label="Evidence legend">
        {EVIDENCE_LEVELS.map((l) => (
          <li key={l} className="flex items-center gap-2"><EvidenceDot level={l} className="size-2" /> {evidence[l].label}</li>
        ))}
      </ul>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {people.map((p) => {
          const name = p.display_name ?? p.username ?? "Member";
          const counts = EVIDENCE_LEVELS.map((l) => [l, p.user_skills.filter((s) => s.evidence_level === l).length] as const).filter(([, n]) => n > 0);
          return (
            <li key={p.id}>
              <Link href={`/u/${p.username}`} className="glass edge group flex h-full flex-col rounded-panel p-6 transition-transform duration-500 ease-out-expo hover:-translate-y-1">
                <div className="flex items-center gap-4">
                  <Avatar name={name} src={avatarUrl(p.avatar_path)} className="size-14 text-lg" />
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold tracking-tight group-hover:text-volt-bright">{name}</p>
                    <p className="truncate font-mono text-xs text-fg-faint">@{p.username}</p>
                  </div>
                </div>
                {p.headline && <p className="mt-4 line-clamp-2 text-sm text-fg-muted">{p.headline}</p>}
                {p.user_skills.length > 0 && (
                  <ul className="mt-4 flex flex-wrap gap-1.5">
                    {p.user_skills.slice(0, 5).map((s) => (
                      <li key={s.skill.name} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs">
                        <EvidenceDot level={s.evidence_level} className="size-1.5" /> {s.skill.name}
                      </li>
                    ))}
                    {p.user_skills.length > 5 && <li className="px-1 py-1 text-xs text-fg-faint">+{p.user_skills.length - 5}</li>}
                  </ul>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-5 text-xs text-fg-faint">
                  {counts.map(([l, n]) => (
                    <span key={l} className="flex items-center gap-1.5"><EvidenceDot level={l} className="size-1.5" /> {n} {evidence[l].label.toLowerCase()}</span>
                  ))}
                  {p.open_to_work && (
                    <span className="ml-auto inline-flex items-center gap-1.5 text-ev-verified"><BriefcaseBusiness className="size-3.5" aria-hidden /> Open to work</span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
