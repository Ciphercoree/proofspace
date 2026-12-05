import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BriefcaseBusiness, GitBranch, Globe, MapPin } from "lucide-react";
import { AssessmentReport, LevelMeter } from "@/components/intelligence/AssessmentReport";
import { SkillGraph } from "@/components/intelligence/SkillGraph";
import { ProjectCard } from "@/components/public/ProjectCard";
import { Avatar } from "@/components/ui/Avatar";
import { EvidenceBadge, EvidenceDot } from "@/components/ui/EvidenceBadge";
import { getPublicProfile, getPublicVerifications } from "@/lib/data/public";
import { VerificationList } from "@/components/verification/VerificationList";
import { ProfileActions } from "@/components/community/ProfileActions";
import { EVIDENCE_LEVELS, evidence } from "@/lib/evidence";
import { avatarUrl } from "@/lib/supabase/env";
import { ACCOUNT_TYPES } from "@/lib/validation/profile";

/** The database only checks the https:// prefix, so a malformed link mustn't break the page. */
function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url.replace(/^https:\/\//, "");
  }
}

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const data = await getPublicProfile((await params).username);
  if (!data) return { title: "Profile not found", robots: { index: false } };
  const name = data.profile.display_name ?? data.profile.username ?? "Member";
  return { title: name, description: data.profile.headline ?? `${name} on PROOFSPACE` };
}

export default function PublicProfilePage(props: PageProps<"/u/[username]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[70svh] max-w-7xl animate-pulse px-5 pt-40" />}>
      <ProfileView params={props.params} />
    </Suspense>
  );
}

async function ProfileView({ params }: { params: PageProps<"/u/[username]">["params"] }) {
  const { username } = await params;
  if (!/^[a-z0-9_-]{3,30}$/i.test(username)) notFound();
  const data = await getPublicProfile(username);
  if (!data) notFound();
  const { profile: p, skills, projects, graph, assessments, rubrics } = data;
  const records = await getPublicVerifications(p.id);
  const name = p.display_name ?? p.username ?? "Member";
  const typeLabel = ACCOUNT_TYPES.find(([id]) => id === p.account_type)?.[1];

  return (
    <article className="mx-auto max-w-7xl px-5 pb-28 pt-36 sm:px-8">
      <header className="relative grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
        <div aria-hidden className="glow absolute -left-40 -top-40 -z-10 size-[30rem] opacity-30" />
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar name={name} src={avatarUrl(p.avatar_path)} className="size-28 text-4xl ring-4 ring-bg-raised" />
          <div>
            <h1 className="text-[clamp(2.4rem,5vw,4.25rem)] font-bold leading-none tracking-[-0.04em]">{name}</h1>
            <p className="mt-2 font-mono text-sm text-fg-faint">@{p.username}{typeLabel ? ` · ${typeLabel}` : ""}</p>
            {p.headline && <p className="mt-4 max-w-2xl text-lg text-fg-muted">{p.headline}</p>}
            <Suspense fallback={null}>
              <ProfileActions profileId={p.id} username={p.username ?? ""} />
            </Suspense>
          </div>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm">
          {p.open_to_work && (
            <li className="inline-flex items-center gap-2 rounded-full border border-ev-verified/40 bg-ev-verified/[0.08] px-3.5 py-2 text-ev-verified">
              <BriefcaseBusiness className="size-4" aria-hidden /> Open to opportunities
            </li>
          )}
          {p.location && (
            <li className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-2 text-fg-muted">
              <MapPin className="size-4" aria-hidden /> {p.location}
            </li>
          )}
          {p.github_username && (
            <li>
              <a href={`https://github.com/${p.github_username}`} rel="nofollow noopener noreferrer" target="_blank" className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-2 text-fg-muted hover:text-fg">
                <GitBranch className="size-4" aria-hidden /> {p.github_username} <span className="sr-only">(not yet verified)</span>
              </a>
            </li>
          )}
          {p.website && (
            <li>
              <a href={p.website} rel="nofollow noopener noreferrer ugc" target="_blank" className="inline-flex items-center gap-2 rounded-full border border-line px-3.5 py-2 text-fg-muted hover:text-fg">
                <Globe className="size-4" aria-hidden /> {hostOf(p.website)}
              </a>
            </li>
          )}
        </ul>
      </header>

      {p.bio && (
        <section className="mt-14 max-w-3xl">
          <h2 className="sr-only">About</h2>
          {p.bio.split(/\n{2,}/).map((para, i) => (
            <p key={i} className="mt-4 whitespace-pre-line text-lg leading-relaxed text-fg-muted first:mt-0">{para}</p>
          ))}
        </section>
      )}

      <section className="mt-20" aria-labelledby="skills-h">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="skills-h" className="text-3xl font-bold tracking-tight">Skills</h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-fg-muted" aria-label="Legend">
            {EVIDENCE_LEVELS.map((l) => (
              <li key={l} className="flex items-center gap-2"><EvidenceDot level={l} className="size-2" /> {evidence[l].label}</li>
            ))}
          </ul>
        </div>
        {skills.length ? (
          <>
            {skills.length >= 3 && (
              <div className="mt-8">
                <SkillGraph data={graph} />
              </div>
            )}
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {skills.map((s) => {
                const a = assessments[s.id];
                return (
                  <li key={s.id} className="glass edge rounded-card px-5 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold">{s.skill.name}</p>
                        <p className="mt-0.5 text-xs text-fg-faint">Self-rated {s.proficiency}</p>
                      </div>
                      <EvidenceBadge level={s.evidence_level} />
                    </div>
                    {a && (
                      <details className="mt-3 border-t border-line pt-3">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs text-fg-muted">
                          <LevelMeter level={a.overall_level} /> <span className="text-volt-bright">AI report</span>
                        </summary>
                        <div className="mt-4">
                          <AssessmentReport a={a} rubric={rubrics[a.rubric_id] ?? null} publicView />
                        </div>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="mt-6 text-fg-muted">No public skills yet.</p>
        )}
      </section>

      {records.length > 0 && (
        <section className="mt-20" aria-labelledby="verification-h">
          <h2 id="verification-h" className="text-3xl font-bold tracking-tight">Verification</h2>
          <p className="mt-3 max-w-2xl text-sm text-fg-muted">Specific things that were checked, each with its method, issuer and date.</p>
          <div className="mt-8"><VerificationList records={records} username={p.username ?? ""} /></div>
        </section>
      )}

      <section className="mt-20" aria-labelledby="projects-h">
        <h2 id="projects-h" className="text-3xl font-bold tracking-tight">Projects</h2>
        {projects.length ? (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((pr) => (
              <li key={pr.id}>
                <ProjectCard href={`/u/${p.username}/${pr.slug}`} title={pr.title} summary={pr.summary} technologies={pr.technologies} cover={pr.cover_url} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-fg-muted">No published projects yet.</p>
        )}
      </section>
    </article>
  );
}
