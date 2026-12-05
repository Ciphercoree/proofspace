/**
 * Labels and rules for opportunities and applications. Client-safe: shared by
 * the marketplace, the member dashboard and Employer Studio so the wording of a
 * status can never differ between what a candidate and an employer see.
 */
import type { ApplicationStatus, OpportunityCategory, OpportunityStatus, WorkMode } from "@/lib/db/types";

export const CATEGORIES: Record<OpportunityCategory, string> = {
  internship: "Internship",
  full_time: "Full-time role",
  part_time: "Part-time role",
  freelance: "Freelance project",
  open_source: "Open-source contribution",
  competition: "Competition",
  hackathon: "Hackathon",
  mentorship: "Mentorship",
  collaboration: "Collaboration",
  sponsored_challenge: "Sponsored challenge",
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as OpportunityCategory[];

export const WORK_MODES: Record<WorkMode, string> = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" };
export const WORK_MODE_KEYS = Object.keys(WORK_MODES) as WorkMode[];

export const OPP_STATUS: Record<OpportunityStatus, string> = { draft: "Draft", open: "Open", closed: "Closed" };

export const APP_STATUS: Record<ApplicationStatus, { label: string; candidate: string }> = {
  submitted: { label: "Submitted", candidate: "Sent. The team hasn’t opened it yet." },
  reviewing: { label: "Reviewing", candidate: "The team is reviewing your application." },
  shortlisted: { label: "Shortlisted", candidate: "You’re on the shortlist." },
  interviewing: { label: "Interviewing", candidate: "You’re in the interview stage." },
  offered: { label: "Offered", candidate: "You’ve received an offer." },
  hired: { label: "Hired", candidate: "You were hired. Congratulations." },
  rejected: { label: "Not progressing", candidate: "The team decided not to move forward." },
  withdrawn: { label: "Withdrawn", candidate: "You withdrew this application." },
};

/** Columns of the Studio pipeline, in order. Withdrawn applications are listed separately. */
export const PIPELINE: ApplicationStatus[] = ["submitted", "reviewing", "shortlisted", "interviewing", "offered", "hired", "rejected"];
/** Statuses the team may set. Only the applicant can withdraw. */
export const TEAM_STATUSES = PIPELINE;

export const CLOSED_STATUSES: ApplicationStatus[] = ["hired", "rejected", "withdrawn"];

/**
 * What each organisation plan allows. The database enforces the same numbers.
 * The paid Studio plan is not on sale yet and nobody is charged; its limits are
 * left unset until it launches rather than guessed here.
 */
export const PLAN_LIMITS: Record<"early_access" | "studio", { label: string; openOpportunities: number | null; seats: number | null }> = {
  early_access: { label: "Early access", openOpportunities: 3, seats: 5 },
  studio: { label: "Studio", openOpportunities: null, seats: null },
};

export function isPastDeadline(deadline: string | null, today = new Date()) {
  if (!deadline) return false;
  return deadline < today.toISOString().slice(0, 10);
}

/** Strips characters PostgREST treats as syntax in filter strings, for user-supplied search text. */
export function cleanSearch(q: string | null | undefined, max = 80) {
  return (q ?? "").replace(/[%_,()*\\:"'.]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
