import type { Profile } from "@/lib/db/types";

export type CompletionItem = { id: string; label: string; done: boolean; href: string };

/**
 * Profile completeness, computed only from what is really there. Each item is
 * something a visitor would actually notice; nothing is weighted to flatter.
 */
export function profileCompletion(
  profile: Pick<Profile, "username" | "display_name" | "headline" | "bio" | "avatar_path" | "location" | "visibility">,
  counts: { skills: number; publishedProjects: number; projectsWithSkills: number },
): { percent: number; items: CompletionItem[] } {
  const items: CompletionItem[] = [
    { id: "identity", label: "Choose a username and display name", done: Boolean(profile.username && profile.display_name), href: "/dashboard/profile" },
    { id: "headline", label: "Write a one-line headline", done: Boolean(profile.headline), href: "/dashboard/profile" },
    { id: "bio", label: "Add a short bio", done: Boolean(profile.bio && profile.bio.length >= 40), href: "/dashboard/profile" },
    { id: "avatar", label: "Upload a profile photo", done: Boolean(profile.avatar_path), href: "/dashboard/profile" },
    { id: "skills", label: "Add at least 3 skills", done: counts.skills >= 3, href: "/dashboard/skills" },
    { id: "project", label: "Publish your first project", done: counts.publishedProjects >= 1, href: "/dashboard/projects/new" },
    { id: "linked", label: "Link a project to the skills it demonstrates", done: counts.projectsWithSkills >= 1, href: "/dashboard/projects" },
    { id: "public", label: "Make your profile public", done: profile.visibility === "public", href: "/dashboard/profile" },
  ];
  const done = items.filter((i) => i.done).length;
  return { percent: Math.round((done / items.length) * 100), items };
}
