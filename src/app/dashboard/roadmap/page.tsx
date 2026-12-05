import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check, CircleDashed, Loader, Trash2 } from "lucide-react";
import { archiveRoadmap, deleteMilestone, setMilestoneStatus } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { CustomStepForm } from "@/components/intelligence/CustomStepForm";
import { RoleChooser, type RoleOption } from "@/components/intelligence/RoleChooser";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { getMyRoadmap } from "@/lib/data/intelligence";
import type { Milestone } from "@/lib/db/types";
import { planRoadmap, readiness, stageOf } from "@/lib/growth/plan";

export const metadata: Metadata = { title: "Roadmap" };

export default function RoadmapPage() {
  return (
    <>
      <DashHeader
        title="Roadmap"
        intro="Pick a role you’re working towards. Your roadmap compares what that role needs with the skills and evidence you actually have, and updates itself as you add evidence."
      />
      <Suspense fallback={<DashSkeleton />}>
        <Roadmap />
      </Suspense>
    </>
  );
}

const STAGE_LABEL = ["Not started", "On your profile", "Backed by evidence", "Assessed"] as const;
const KIND_LABEL = { learn: "Learn", build: "Build", assess: "Assess", challenge: "Challenge", custom: "Your step" } as const;

function StatusControls({ m }: { m: Milestone }) {
  return (
    <div className="flex gap-1" role="group" aria-label={`Progress for ${m.title}`}>
      {(["todo", "doing", "done"] as const).map((s) => (
        <form key={s} action={setMilestoneStatus}>
          <input type="hidden" name="id" value={m.id} />
          <input type="hidden" name="status" value={s} />
          <button type="submit" aria-pressed={m.status === s} className={`rounded-full px-2.5 py-1 text-xs capitalize ${m.status === s ? "bg-fg/[0.1] text-fg" : "text-fg-faint hover:text-fg"}`}>
            {s === "todo" ? "To do" : s === "doing" ? "Doing" : "Done"}
          </button>
        </form>
      ))}
    </div>
  );
}

async function Roadmap() {
  const { roadmap, role, roles, held, milestones } = await getMyRoadmap();
  const heldIds = new Set(held.map((h) => h.skill_id));
  const options: RoleOption[] = roles.map((r) => ({
    id: r.id, title: r.title, summary: r.summary, readiness: readiness(r.skills, held).percent,
    skills: r.skills.map((s) => ({ ...s, held: heldIds.has(s.skill_id) })),
  }));

  if (!roles.length) {
    return <p className="text-sm text-fg-muted">Career roles aren’t available yet. Apply the latest database migration.</p>;
  }
  if (!roadmap || !role) {
    return (
      <Panel title="Choose where you’re heading">
        <RoleChooser roles={options} />
      </Panel>
    );
  }

  const plan = planRoadmap(role.skills, held);
  const met = new Map(plan.map((p) => [`${p.skill_id}:${p.kind}`, p.met]));
  const ready = readiness(role.skills, held);
  const gap = milestones.filter((m) => m.source === "gap");
  const extra = milestones.filter((m) => m.source !== "gap");
  const bySkill = role.skills
    .slice()
    .sort((a, b) => (a.importance === b.importance ? 0 : a.importance === "core" ? -1 : 1))
    .map((rs) => ({ rs, steps: gap.filter((m) => m.skill_id === rs.skill_id).sort((a, b) => a.position - b.position), stage: stageOf(held.find((h) => h.skill_id === rs.skill_id)) }));
  const heldBySkill = new Map(held.map((h) => [h.skill_id, h]));

  return (
    <div className="space-y-6">
      <section className="glass edge grid gap-6 rounded-panel p-6 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-fg-faint">Working towards</p>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">{role.title}</h2>
          {roadmap.goal && <p className="mt-2 text-fg-muted">“{roadmap.goal}”</p>}
          <dl className="mt-5 grid grid-cols-3 gap-4 text-sm sm:max-w-md">
            <div><dt className="text-xs text-fg-faint">On profile</dt><dd className="font-mono text-lg">{ready.onProfile}/{ready.total}</dd></div>
            <div><dt className="text-xs text-fg-faint">Evidenced</dt><dd className="font-mono text-lg">{ready.evidenced}/{ready.total}</dd></div>
            <div><dt className="text-xs text-fg-faint">Assessed</dt><dd className="font-mono text-lg">{ready.assessed}/{ready.total}</dd></div>
          </dl>
        </div>
        <div className="text-center">
          <p className="text-5xl font-bold tracking-tight">{ready.percent}%</p>
          <p className="mt-1 max-w-[12rem] text-xs text-fg-faint">coverage of this role’s skills by your profile, evidence and assessments (core skills count double)</p>
        </div>
      </section>

      <Panel title="Skill by skill">
        <ol className="space-y-3">
          {bySkill.map(({ rs, steps, stage }) => {
            const h = heldBySkill.get(rs.skill_id);
            return (
              <li key={rs.skill_id} className="rounded-2xl border border-line p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {h ? <EvidenceDot level={h.evidence_level} /> : <span className="size-2.5 rounded-full border border-dashed border-fg-faint" aria-hidden />}
                    <p className="font-semibold">{rs.name}</p>
                    <span className="rounded-full bg-fg/[0.06] px-2 py-0.5 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-fg-faint">{rs.importance}</span>
                  </div>
                  <p className="text-xs text-fg-muted">
                    {STAGE_LABEL[stage]} · target {rs.target}
                    {h && <> · <Link href={`/dashboard/skills/${h.user_skill_id}`} className="text-volt-bright hover:underline">open skill</Link></>}
                  </p>
                </div>
                {/* progress track */}
                <div className="mt-3 grid grid-cols-3 gap-1.5" aria-hidden>
                  {[1, 2, 3].map((i) => <span key={i} className={`h-1.5 rounded-full ${stage >= i ? "bg-ev-verified" : "bg-fg/10"}`} />)}
                </div>
                <ul className="mt-3 grid gap-2 md:grid-cols-3">
                  {steps.map((m) => {
                    const isMet = met.get(`${m.skill_id}:${m.kind}`);
                    return (
                      <li key={m.id} className={`flex flex-col rounded-xl p-3 text-sm ${isMet ? "bg-ev-verified/[0.07]" : "bg-fg/[0.03]"}`}>
                        <p className="flex items-center gap-2 font-medium">
                          {isMet ? <Check className="size-4 text-ev-verified" aria-hidden /> : m.status === "doing" ? <Loader className="size-4 text-volt-bright" aria-hidden /> : <CircleDashed className="size-4 text-fg-faint" aria-hidden />}
                          {m.title}
                        </p>
                        <p className="mt-1 flex-1 text-xs text-fg-muted">{m.detail}</p>
                        {isMet ? (
                          <p className="mt-2 text-xs text-ev-verified">Met: your {m.kind === "learn" ? "profile" : m.kind === "build" ? "evidence" : "assessment"} shows it</p>
                        ) : (
                          <div className="mt-2"><StatusControls m={m} /></div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
      </Panel>

      <Panel title="Challenges and your own steps">
        {extra.length ? (
          <ul className="mb-6 divide-y divide-line rounded-2xl border border-line">
            {extra.map((m) => (
              <li key={m.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    <span className="mr-2 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-volt-bright">{KIND_LABEL[m.kind]}</span>
                    {m.title}
                  </p>
                  {m.detail && <p className="mt-1 text-sm text-fg-muted">{m.detail}</p>}
                  {m.source === "assessment" && <p className="mt-1 text-xs text-fg-faint">Suggested by an AI assessment</p>}
                </div>
                <StatusControls m={m} />
                <form action={deleteMilestone}>
                  <input type="hidden" name="id" value={m.id} />
                  <button type="submit" aria-label={`Remove ${m.title}`} className="grid size-8 place-items-center rounded-lg text-fg-faint hover:bg-danger/10 hover:text-danger"><Trash2 className="size-4" aria-hidden /></button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-6 text-sm text-fg-muted">Challenges suggested by your AI assessments can be added here from a skill’s report. You can also add your own steps.</p>
        )}
        <CustomStepForm roadmapId={roadmap.id} />
      </Panel>

      <details className="rounded-panel border border-line p-6">
        <summary className="cursor-pointer font-semibold">Change target role</summary>
        <p className="mt-3 text-sm text-fg-muted">Starting a new roadmap archives this one. Your skills and evidence are not affected.</p>
        <div className="mt-6"><RoleChooser roles={options} current={role.id} cta="Start new roadmap" /></div>
        <form action={archiveRoadmap} className="mt-6 border-t border-line pt-6">
          <input type="hidden" name="id" value={roadmap.id} />
          <button type="submit" className="text-sm text-fg-muted hover:text-danger">Archive this roadmap without a new one</button>
        </form>
      </details>
    </div>
  );
}
