import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getUser } from "@/lib/auth/dal";
import { getMyHeldSkills } from "@/lib/data/intelligence";
import type {
  Application, ApplicationStatus, Opportunity, OpportunityCategory, OpportunitySkill, Organization, ThreadMessage, WorkMode,
} from "@/lib/db/types";
import type { HeldSkill } from "@/lib/matching/match";
import { CATEGORY_KEYS, WORK_MODE_KEYS, cleanSearch, isPastDeadline } from "@/lib/opportunities";
import { supabaseConfigured, supabaseUrl } from "@/lib/supabase/env";
import { createClient, createPublicClient } from "@/lib/supabase/server";

/**
 * Marketplace reads. Listings and organisation pages use the anonymous client,
 * so they only ever show what RLS lets anyone see (open and closed listings,
 * never drafts). Member-specific reads use the signed-in client.
 */

export type OrgCard = Pick<Organization, "slug" | "name" | "logo_path" | "verified_at">;
export type ListingCard = Pick<
  Opportunity, "id" | "title" | "category" | "summary" | "location" | "work_mode" | "compensation" | "deadline" | "status" | "published_at"
> & { org: OrgCard; skills: OpportunitySkill[] };

const CARD_FIELDS =
  "id, title, category, summary, location, work_mode, compensation, deadline, status, published_at, org:organizations!inner(slug, name, logo_path, verified_at), opportunity_skills(importance, skill:skills(id, name))";

type RawCard = Omit<ListingCard, "skills"> & { opportunity_skills: { importance: "required" | "nice"; skill: { id: string; name: string } }[] };
const toCard = ({ opportunity_skills, ...rest }: RawCard): ListingCard => ({
  ...rest,
  skills: opportunity_skills.map((s) => ({ skill_id: s.skill.id, name: s.skill.name, importance: s.importance })),
});

export type ListingFilters = { q: string; category: OpportunityCategory | null; mode: WorkMode | null; location: string; skill: string | null };

/** Parses search params into safe filter values; anything unknown is dropped. */
export function parseFilters(sp: Record<string, string | string[] | undefined>): ListingFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? "";
  const category = one("category") as OpportunityCategory;
  const mode = one("mode") as WorkMode;
  const skill = one("skill");
  return {
    q: cleanSearch(one("q")),
    category: CATEGORY_KEYS.includes(category) ? category : null,
    mode: WORK_MODE_KEYS.includes(mode) ? mode : null,
    location: cleanSearch(one("location"), 60),
    skill: /^[0-9a-f-]{36}$/i.test(skill) ? skill : null,
  };
}

export async function listOpportunities(f: ListingFilters): Promise<ListingCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("opportunities");
  if (!supabaseConfigured) return [];
  const db = createPublicClient();
  let query = db.from("opportunities").select(CARD_FIELDS).eq("status", "open").order("published_at", { ascending: false }).limit(60);
  if (f.q) query = query.or(`title.ilike.%${f.q}%,summary.ilike.%${f.q}%`);
  if (f.category) query = query.eq("category", f.category);
  if (f.mode) query = query.eq("work_mode", f.mode);
  if (f.location) query = query.ilike("location", `%${f.location}%`);
  if (f.skill) {
    const { data: ids } = await db.from("opportunity_skills").select("opportunity_id").eq("skill_id", f.skill);
    const list = (ids ?? []).map((r) => r.opportunity_id as string);
    if (!list.length) return [];
    query = query.in("id", list);
  }
  const { data } = await query;
  return ((data ?? []) as unknown as RawCard[]).map(toCard).filter((o) => !isPastDeadline(o.deadline));
}

export async function getOpportunity(id: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`opportunity:${id}`);
  if (!supabaseConfigured || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = createPublicClient();
  const { data } = await db
    .from("opportunities")
    .select("*, org:organizations!inner(id, slug, name, tagline, logo_path, verified_at, website, location), opportunity_skills(importance, skill:skills(id, name))")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const { opportunity_skills, org, ...opp } = data as unknown as Opportunity & {
    org: Pick<Organization, "id" | "slug" | "name" | "tagline" | "logo_path" | "verified_at" | "website" | "location">;
    opportunity_skills: RawCard["opportunity_skills"];
  };
  return {
    opportunity: opp as Opportunity,
    org,
    skills: opportunity_skills
      .map((s) => ({ skill_id: s.skill.id, name: s.skill.name, importance: s.importance }))
      .sort((a, b) => (a.importance === b.importance ? a.name.localeCompare(b.name) : a.importance === "required" ? -1 : 1)),
  };
}

export async function getOrganization(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`org:${slug.toLowerCase()}`);
  if (!supabaseConfigured) return null;
  const db = createPublicClient();
  const { data: org } = await db.from("organizations").select("*").eq("slug", slug.toLowerCase()).maybeSingle();
  if (!org) return null;
  const { data } = await db.from("opportunities").select(CARD_FIELDS).eq("org_id", org.id).eq("status", "open").order("published_at", { ascending: false });
  return {
    org: org as Organization,
    open: ((data ?? []) as unknown as RawCard[]).map(toCard).filter((o) => !isPastDeadline(o.deadline)),
  };
}

export function orgLogoUrl(path: string | null | undefined) {
  if (!path || !supabaseUrl) return null;
  return `${supabaseUrl}/storage/v1/object/public/org-logos/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/* ── The signed-in member's side ──────────────────────────────────────── */

export type MemberContext = {
  signedIn: boolean;
  onboarded: boolean;
  orgId: string | null;
  held: HeldSkill[];
  saved: string[];
  applied: Record<string, { id: string; status: ApplicationStatus }>;
};

const NOBODY: MemberContext = { signedIn: false, onboarded: false, orgId: null, held: [], saved: [], applied: {} };

/** Who is looking, for matching and button states. Never cached: it is per person. */
export async function getMemberContext(): Promise<MemberContext> {
  const user = await getUser();
  if (!user) return NOBODY;
  const db = await createClient();
  const [profile, held, saved, applied, org] = await Promise.all([
    db.from("profiles").select("onboarded_at").eq("id", user.id).maybeSingle(),
    getMyHeldSkills(db, user.id),
    db.from("saved_opportunities").select("opportunity_id").eq("user_id", user.id),
    db.from("applications").select("id, opportunity_id, status").eq("applicant_id", user.id),
    db.from("org_members").select("org_id").eq("user_id", user.id).maybeSingle(),
  ]);
  return {
    signedIn: true,
    onboarded: Boolean(profile.data?.onboarded_at),
    orgId: (org.data?.org_id as string | undefined) ?? null,
    held: held.map((h) => ({ skill_id: h.skill_id, evidence_level: h.evidence_level, evidence_count: h.evidence_count })),
    saved: (saved.data ?? []).map((r) => r.opportunity_id as string),
    applied: Object.fromEntries(
      ((applied.data ?? []) as { id: string; opportunity_id: string; status: ApplicationStatus }[]).map((a) => [a.opportunity_id, { id: a.id, status: a.status }]),
    ),
  };
}

export type MyApplicationRow = Pick<Application, "id" | "status" | "created_at" | "updated_at"> & {
  opportunity: Pick<Opportunity, "id" | "title" | "category" | "status"> & { org: Pick<Organization, "slug" | "name"> };
};

/** The member's applications, saved listings and invitations. RLS limits every query to their own rows. */
export async function getMyOpportunities(userId: string) {
  const db = await createClient();
  const [apps, saved, invites] = await Promise.all([
    db
      .from("applications")
      .select("id, status, created_at, updated_at, opportunity:opportunities!inner(id, title, category, status, org:organizations!inner(slug, name))")
      .eq("applicant_id", userId)
      .order("updated_at", { ascending: false }),
    db
      .from("saved_opportunities")
      .select(`created_at, opportunity:opportunities!inner(${CARD_FIELDS})`)
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    db
      .from("opportunity_invites")
      .select("id, message, created_at, opportunity:opportunities!inner(id, title, status, org:organizations!inner(slug, name))")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
  ]);
  return {
    applications: (apps.data ?? []) as unknown as MyApplicationRow[],
    saved: ((saved.data ?? []) as unknown as { opportunity: RawCard }[]).map((r) => toCard(r.opportunity)),
    invites: (invites.data ?? []) as unknown as {
      id: string; message: string | null; created_at: string;
      opportunity: { id: string; title: string; status: string; org: { slug: string; name: string } };
    }[],
  };
}

/** One of the member's own applications with its message thread. */
export async function getMyApplication(userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await createClient();
  const { data } = await db
    .from("applications")
    .select("*, opportunity:opportunities!inner(id, title, category, status, org:organizations!inner(slug, name))")
    .eq("id", id)
    .eq("applicant_id", userId)
    .maybeSingle();
  if (!data) return null;
  const { data: messages } = await db.from("application_messages").select("*").eq("application_id", id).order("created_at");
  return {
    application: data as unknown as Application & MyApplicationRow,
    messages: (messages ?? []) as ThreadMessage[],
  };
}
