/* eslint-disable @next/next/no-img-element -- logos come from the public org-logos bucket and are tiny */
import Link from "next/link";
import { BadgeCheck, Building2, CalendarClock, MapPin, Wallet } from "lucide-react";
import type { ApplicationStatus, Organization } from "@/lib/db/types";
import type { ListingCard } from "@/lib/data/opportunities";
import type { MatchStage, OpportunityMatch } from "@/lib/matching/match";
import { APP_STATUS, CATEGORIES, WORK_MODES } from "@/lib/opportunities";
import { ORG_VERIFY_METHOD } from "@/lib/verification/labels";

export function OrgLogo({ name, src, className = "size-11" }: { name: string; src: string | null; className?: string }) {
  if (src) return <img src={src} alt={`${name} logo`} className={`shrink-0 rounded-xl border border-line bg-bg-raised object-contain ${className}`} />;
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-xl border border-line bg-bg-raised text-fg-faint ${className}`}>
      <Building2 className="size-1/2" />
    </span>
  );
}

/** Shown only when the platform itself has set verified_at. Organisations can't set it. */
export function OrgVerified({ org }: { org: Pick<Organization, "verified_at"> & Partial<Pick<Organization, "verification_method">> }) {
  if (!org.verified_at) return null;
  const how = org.verification_method ? `: ${ORG_VERIFY_METHOD[org.verification_method]}` : "";
  return (
    <span
      className="inline-flex items-center gap-1 text-xs text-ev-verified"
      title={`PROOFSPACE confirmed this organisation’s identity on ${formatDate(org.verified_at)}${how}. It doesn’t vouch for its opportunities.`}
    >
      <BadgeCheck className="size-3.5" aria-hidden />
      Verified organisation
    </span>
  );
}

export function formatDate(d: string) {
  return new Date(d.length === 10 ? `${d}T00:00:00Z` : d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function OppMeta({ o }: { o: Pick<ListingCard, "work_mode" | "location" | "compensation" | "deadline"> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-fg-muted">
      <li className="inline-flex items-center gap-1.5">
        <MapPin className="size-3.5 text-fg-faint" aria-hidden />
        {WORK_MODES[o.work_mode]}
        {o.location ? ` · ${o.location}` : ""}
      </li>
      {o.compensation && (
        <li className="inline-flex items-center gap-1.5">
          <Wallet className="size-3.5 text-fg-faint" aria-hidden />
          {o.compensation}
        </li>
      )}
      {o.deadline && (
        <li className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-3.5 text-fg-faint" aria-hidden />
          Apply by {formatDate(o.deadline)}
        </li>
      )}
    </ul>
  );
}

export function MatchMeter({ match }: { match: OpportunityMatch }) {
  if (match.score === null) return null;
  return (
    <div className="flex items-center gap-3" aria-label={`Skill match ${match.score} percent. ${match.summary}`}>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-fg/[0.08]" aria-hidden>
        <div className="h-full rounded-full bg-volt-bright" style={{ width: `${match.score}%` }} />
      </div>
      <span className="font-mono text-xs text-fg-muted">{match.score}% skill match</span>
    </div>
  );
}

const STAGE_STYLE: Record<MatchStage, string> = {
  missing: "border-dashed border-line-strong text-fg-faint",
  claimed: "border-line-strong text-fg-muted",
  evidenced: "border-volt/50 text-fg",
  assessed: "border-volt bg-volt/15 text-fg",
};

/** Line-by-line explanation of a match: the only inputs are skills and evidence. */
export function MatchExplain({ match }: { match: OpportunityMatch }) {
  if (match.score === null) return <p className="text-sm text-fg-muted">{match.summary}</p>;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-sm font-semibold">{match.summary}</p>
        <MatchMeter match={match} />
      </div>
      <ul className="mt-4 grid gap-2">
        {match.lines.map((l) => (
          <li key={l.skill_id} className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${STAGE_STYLE[l.stage]}`}>
            <span>
              <span className="font-medium">{l.name}</span>
              <span className="ml-2 text-xs text-fg-faint">{l.importance === "required" ? "Required" : "Nice to have"}</span>
            </span>
            <span className="text-right text-xs text-fg-muted">{l.reason}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-fg-faint">
        How this is worked out: each skill counts by how far along it is on your profile (claimed, evidenced, assessed). Required skills count double.
        Nothing else about you is used.
      </p>
    </div>
  );
}

export function AppStatusPill({ status }: { status: ApplicationStatus }) {
  const tone =
    status === "hired" || status === "offered"
      ? "bg-ev-verified/15 text-ev-verified"
      : status === "rejected" || status === "withdrawn"
        ? "bg-fg/[0.07] text-fg-faint"
        : status === "submitted"
          ? "bg-fg/[0.07] text-fg-muted"
          : "bg-volt/15 text-volt-bright";
  return <span className={`rounded-full px-2.5 py-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] ${tone}`}>{APP_STATUS[status].label}</span>;
}

export function OpportunityCard({
  o,
  logo,
  match,
  badge,
}: {
  o: ListingCard;
  logo: string | null;
  match?: OpportunityMatch | null;
  badge?: React.ReactNode;
}) {
  const required = o.skills.filter((s) => s.importance === "required");
  return (
    <article className="glass edge group relative flex h-full flex-col rounded-panel p-6 transition-transform duration-500 ease-out-expo hover:-translate-y-1">
      <div className="flex items-start gap-4">
        <OrgLogo name={o.org.name} src={logo} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-fg-muted">{o.org.name}</p>
          <h3 className="mt-0.5 text-lg font-bold leading-snug tracking-tight">
            <Link href={`/opportunities/${o.id}`} className="after:absolute after:inset-0 group-hover:text-volt-bright">
              {o.title}
            </Link>
          </h3>
        </div>
        {badge}
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-fg-muted">{o.summary}</p>
      <p className="mt-4 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-fg-faint">{CATEGORIES[o.category]}</p>
      <div className="mt-2"><OppMeta o={o} /></div>
      {required.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Required skills">
          {required.slice(0, 5).map((s) => (
            <li key={s.skill_id} className="rounded-full bg-fg/[0.06] px-2.5 py-1 text-xs text-fg-muted">{s.name}</li>
          ))}
          {required.length > 5 && <li className="px-1 py-1 text-xs text-fg-faint">+{required.length - 5}</li>}
        </ul>
      )}
      {match && match.score !== null && (
        <div className="mt-auto pt-5">
          <MatchMeter match={match} />
        </div>
      )}
    </article>
  );
}
