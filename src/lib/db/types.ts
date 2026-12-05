// Row shapes for the tables in supabase/migrations. Keep in sync with the SQL
// (or replace with `supabase gen types typescript` once the project is linked).
import type { EvidenceLevel } from "@/lib/evidence";

export type AccountType =
  | "student" | "beginner" | "professional" | "freelancer" | "developer"
  | "designer" | "recruiter" | "employer" | "organization";
export type AppRole = "member" | "employer" | "admin";
export type Visibility = "public" | "private";
export type Proficiency = "beginner" | "intermediate" | "advanced" | "expert";
export type ProjectStatus = "draft" | "published";

export type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  headline: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  github_username: string | null;
  avatar_path: string | null;
  account_type: AccountType | null;
  role: AppRole;
  visibility: Visibility;
  open_to_work: boolean;
  onboarded_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Skill = { id: string; slug: string; name: string; category_id: number | null };
export type SkillCategory = { id: number; slug: string; name: string; sort: number };

export type UserSkill = {
  id: string;
  user_id: string;
  skill_id: string;
  proficiency: Proficiency;
  evidence_level: EvidenceLevel;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  skill?: Skill;
};

export type Project = {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  summary: string | null;
  description: string | null;
  my_role: string | null;
  repo_url: string | null;
  demo_url: string | null;
  video_url: string | null;
  technologies: string[];
  cover_path: string | null;
  status: ProjectStatus;
  started_on: string | null;
  completed_on: string | null;
  allow_comments: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectAsset = {
  id: string;
  project_id: string;
  kind: "image" | "document";
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  caption: string | null;
  created_at: string;
};

export type Collaborator = {
  user_id: string;
  username: string;
  display_name: string | null;
  role: string | null;
  status: "invited" | "accepted";
};

// ── Phase 3 ─────────────────────────────────────────────────────────
export type SkillEvidence = {
  id: string;
  user_skill_id: string;
  user_id: string;
  kind: "project" | "link" | "note";
  project_id: string | null;
  title: string;
  url: string | null;
  note: string | null;
  created_at: string;
};

export type AssessmentStatus = "pending" | "completed" | "failed";

export type AssessmentRow = {
  id: string;
  user_id: string;
  user_skill_id: string;
  skill_id: string;
  rubric_id: string;
  method: "ai" | "human";
  provider: string | null;
  model: string | null;
  status: AssessmentStatus;
  evidence: { ref: string; kind: string; title: string; project_id?: string | null; url?: string | null }[];
  result: import("@/lib/ai/types").AssessmentOutput | null;
  overall_level: 1 | 2 | 3 | 4 | null;
  sufficiency: import("@/lib/assessment/rubric").Sufficiency | null;
  promoted: boolean;
  error: string | null;
  created_at: string;
  completed_at: string | null;
};

export type CareerRole = { id: number; slug: string; title: string; summary: string; sort: number };

export type Roadmap = {
  id: string;
  user_id: string;
  role_id: number;
  goal: string | null;
  status: "active" | "archived";
  refreshed_at: string;
  created_at: string;
  updated_at: string;
};

export type Milestone = {
  id: string;
  roadmap_id: string;
  user_id: string;
  skill_id: string | null;
  kind: "learn" | "build" | "assess" | "challenge" | "custom";
  source: "gap" | "assessment" | "custom";
  title: string;
  detail: string | null;
  position: number;
  status: "todo" | "doing" | "done";
  assessment_id: string | null;
  completed_at: string | null;
  created_at: string;
};

/* ── Phase 4: opportunities and Employer Studio ─────────────────────────── */

export type OpportunityCategory =
  | "internship" | "full_time" | "part_time" | "freelance" | "open_source"
  | "competition" | "hackathon" | "mentorship" | "collaboration" | "sponsored_challenge";
export type WorkMode = "remote" | "hybrid" | "onsite";
export type OpportunityStatus = "draft" | "open" | "closed";
export type ApplicationStatus =
  | "submitted" | "reviewing" | "shortlisted" | "interviewing" | "offered" | "hired" | "rejected" | "withdrawn";

export type Organization = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  about: string | null;
  website: string | null;
  location: string | null;
  size: string | null;
  logo_path: string | null;
  plan: "early_access" | "studio";
  verified_at: string | null;
  verification_method: "domain" | "registry" | "documents" | null;
  verification_note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type OrgMember = { org_id: string; user_id: string; role: "owner" | "recruiter"; added_at: string };

export type Opportunity = {
  id: string;
  org_id: string;
  created_by: string | null;
  title: string;
  category: OpportunityCategory;
  summary: string;
  description: string | null;
  location: string | null;
  work_mode: WorkMode;
  compensation: string | null;
  deadline: string | null;
  status: OpportunityStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type OpportunitySkill = { skill_id: string; name: string; importance: "required" | "nice" };

/** What an applicant shared, frozen at the moment they applied. Built by the database, never by the client. */
export type ApplicationSnapshot = {
  profile: {
    username: string; display_name: string | null; headline: string | null; bio: string | null; location: string | null;
    website: string | null; github_username: string | null; avatar_path: string | null; visibility: string;
  } | null;
  skills: {
    skill_id: string; name: string; proficiency: string; evidence_level: import("@/lib/evidence").EvidenceLevel;
    assessment: { level: number | null; sufficiency: string | null; summary: string | null; completed_at: string } | null;
  }[];
  projects: {
    id: string; slug: string; title: string; summary: string | null; technologies: string[] | null;
    repo_url: string | null; demo_url: string | null; skills: string[];
  }[];
  shared_at: string;
};

export type Application = {
  id: string;
  opportunity_id: string;
  applicant_id: string;
  status: ApplicationStatus;
  cover_note: string | null;
  snapshot: ApplicationSnapshot;
  created_at: string;
  updated_at: string;
};

export type ThreadMessage = { id: string; application_id: string; sender_id: string | null; body: string; created_at: string };

/* ── Phase 5: ecosystem ─────────────────────────────────────────────── */

export type NotificationKind =
  | "message" | "application_received" | "application_status" | "application_withdrawn"
  | "opportunity_invite" | "team_invite" | "project_invite" | "credential_offer"
  | "follow" | "comment" | "verification";

export type Notification = {
  id: string;
  user_id: string;
  actor_id: string | null;
  kind: NotificationKind;
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  email_status: "sending" | "sent" | "skipped" | "failed" | null;
  created_at: string;
};

export type NotificationSettings = {
  user_id: string;
  email_enabled: boolean;
  email_messages: boolean;
  email_applications: boolean;
  email_invitations: boolean;
  email_verification: boolean;
  email_community: boolean;
};

export type ReactionKind = "useful" | "well_built" | "learned";

export type ProjectComment = {
  id: string;
  project_id: string;
  author_id: string | null;
  body: string;
  hidden_at: string | null;
  hidden_reason: string | null;
  created_at: string;
  edited_at: string | null;
};

export type ReportTarget = "profile" | "project" | "comment" | "opportunity" | "organization";
export type ReportReason = "spam" | "harassment" | "misleading" | "impersonation" | "inappropriate" | "other";
export type ReportStatus = "open" | "actioned" | "dismissed";

export type VerificationMethod = "github_repo" | "human_review" | "org_credential";
export type VerificationStatus = "pending" | "verified" | "rejected" | "revoked";

export type Verification = {
  id: string;
  user_id: string;
  method: VerificationMethod;
  status: VerificationStatus;
  title: string;
  summary: string | null;
  project_id: string | null;
  user_skill_id: string | null;
  skill_id: string | null;
  issuer_org_id: string | null;
  issuer_user_id: string | null;
  issuer_name: string | null;
  evidence_ref: string | null;
  challenge: string | null;
  decided_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  revocation_reason: string | null;
  created_at: string;
  updated_at: string;
};

export type SubscriptionPlan = "pro" | "studio";
export type Subscription = {
  stripe_subscription_id: string;
  user_id: string | null;
  org_id: string | null;
  plan: SubscriptionPlan;
  status: string;
  quantity: number;
  billing_interval: "month" | "year" | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  livemode: boolean;
};
