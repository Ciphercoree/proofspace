import type { Rubric } from "@/lib/assessment/rubric";

/** The published rubric, shown in full before and after every assessment. */
export function RubricView({ rubric }: { rubric: Rubric }) {
  return (
    <details className="group rounded-2xl border border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm">
        <span>
          <strong>{rubric.title}</strong> <span className="font-mono text-xs text-fg-faint">rubric v{rubric.version} · {rubric.criteria.length} criteria</span>
        </span>
        <span className="text-xs text-volt-bright group-open:hidden">Show criteria</span>
        <span className="hidden text-xs text-volt-bright group-open:inline">Hide</span>
      </summary>
      <div className="border-t border-line px-4 py-4">
        <p className="text-sm text-fg-muted">{rubric.description}</p>
        <ol className="mt-4 space-y-4">
          {rubric.criteria.map((c) => (
            <li key={c.id}>
              <p className="text-sm font-semibold">
                {c.name} <span className="font-mono text-xs font-normal text-fg-faint">weight {c.weight}</span>
              </p>
              <p className="mt-0.5 text-sm text-fg-muted">{c.description}</p>
              <ol className="mt-2 grid gap-1.5 text-xs text-fg-muted sm:grid-cols-2">
                {c.levels.map((l, i) => (
                  <li key={i} className="flex gap-2 rounded-lg bg-fg/[0.03] px-2.5 py-1.5">
                    <span className="font-mono text-fg-faint">{i + 1}</span> {l}
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-fg-faint">
          The overall level is the weighted average of the scored criteria, and is left blank if less than half the weight could be judged.
          A skill is labelled AI-assessed only when the evidence is judged at least adequate and the overall level is at least Developing.
        </p>
      </div>
    </details>
  );
}
