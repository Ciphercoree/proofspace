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
