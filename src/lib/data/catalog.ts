import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Skill, SkillCategory } from "@/lib/db/types";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/server";

export type Catalog = { categories: SkillCategory[]; skills: Skill[] };

/** The curated skill catalogue (custom skills excluded). Public and cached. */
export async function getSkillCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("hours");
  cacheTag("skill-catalog");
  if (!supabaseConfigured) return { categories: [], skills: [] };
  const db = createPublicClient();
  const [cats, skills] = await Promise.all([
    db.from("skill_categories").select("id, slug, name, sort").order("sort"),
    db.from("skills").select("id, slug, name, category_id").is("created_by", null).order("name"),
  ]);
  return { categories: (cats.data ?? []) as SkillCategory[], skills: (skills.data ?? []) as Skill[] };
}
