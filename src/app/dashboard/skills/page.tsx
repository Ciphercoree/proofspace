import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { removeSkill, updateSkill } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { AddSkills } from "@/components/skills/AddSkills";
import { EvidenceBadge } from "@/components/ui/EvidenceBadge";
import { getSkillCatalog } from "@/lib/data/catalog";
import { getMySkills } from "@/lib/data/me";

export const metadata: Metadata = { title: "Skills" };

const LEVELS = ["beginner", "intermediate", "advanced", "expert"] as const;

export default function SkillsPage() {
  return (
    <>
      <DashHeader
        title="Skills"
        intro="Your proficiency rating is self-reported, and it’s labelled that way everywhere. Open a skill to attach evidence and request an assessment: evidence levels change only that way, never by editing."
      />
      <Suspense fallback={<DashSkeleton />}>
        <Manager />
      </Suspense>
    </>
  );
}

async function Manager() {
  const [skills, catalog] = await Promise.all([getMySkills(), getSkillCatalog()]);
  return (
    <div className="space-y-6">
      <Panel title={`Your skills (${skills.length})`}>
        {skills.length ? (
          <ul className="divide-y divide-line">
            {skills.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/skills/${s.id}`} className="font-semibold hover:text-volt-bright">{s.skill.name}</Link>
                  <EvidenceBadge level={s.evidence_level} className="mt-1.5" />
                </div>
                <form action={updateSkill} className="flex items-center gap-2">
                  <input type="hidden" name="id" value={s.id} />
                  <label className="sr-only" htmlFor={`p-${s.id}`}>Self-rated proficiency for {s.skill.name}</label>
                  <select id={`p-${s.id}`} name="proficiency" defaultValue={s.proficiency} className="field !w-auto !py-2 text-sm">
                    {LEVELS.map((l) => (
                      <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>
                    ))}
                  </select>
                  <button type="submit" className="rounded-full border border-line-strong px-3 py-2 text-xs hover:border-fg/60">Save</button>
                </form>
                <form action={updateSkill}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="is_public" value={String(!s.is_public)} />
                  <button type="submit" title={s.is_public ? "Shown on your public profile" : "Hidden from your public profile"} aria-label={s.is_public ? `Hide ${s.skill.name} from public profile` : `Show ${s.skill.name} on public profile`} className="grid size-9 place-items-center rounded-lg text-fg-muted hover:bg-fg/[0.07] hover:text-fg">
                    {s.is_public ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
                  </button>
                </form>
                <form action={removeSkill}>
                  <input type="hidden" name="id" value={s.id} />
                  <button type="submit" aria-label={`Remove ${s.skill.name}`} className="grid size-9 place-items-center rounded-lg text-fg-faint hover:bg-danger/10 hover:text-danger">
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">You haven’t added any skills yet. Pick some below.</p>
        )}
      </Panel>
      <Panel title="Add skills">
        <AddSkills catalog={catalog} owned={skills.map((s) => s.skill_id)} />
      </Panel>
    </div>
  );
}
