import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { Reveal } from "@/components/motion/Reveal";
import { FinalCta } from "@/components/sections/FinalCta";
import { SectionHeading } from "@/components/sections/SectionHeading";
import { phases } from "@/lib/roadmap";

export const metadata: Metadata = {
  title: "About",
  description: "Why PROOFSPACE exists: a fairer way to show, assess and discover what people can actually do.",
};

const PROBLEMS = [
  ["For people", "Talented people struggle to show what they can do, beginners can’t get a first chance, and nobody tells you clearly what to learn next."],
  ["For employers", "A CV is a list of claims. Keyword filters reward people who know the keywords, and good candidates without the usual credentials get filtered out before anyone sees their work."],
  ["For both", "Opportunities are scattered, and the signals in between (badges, endorsements, scores) rarely say what was actually checked."],
];

const PRINCIPLES = [
  ["Evidence over assertion", "A skill is only as strong as the work behind it, and the interface always shows the difference."],
  ["Transparency by default", "Rubrics are public. Matches explain themselves. Verifications name their method."],
  ["People own their data", "You choose what is public, and you can export or delete everything."],
  ["Fairness is a requirement", "Protected characteristics never influence ranking or filtering."],
  ["Growth, not engagement", "No infinite feeds or vanity metrics. The point is to do meaningful work and get better at it."],
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        kicker="About PROOFSPACE"
        lines={["Ability should be", "visible, not assumed."]}
        intro="PROOFSPACE is a platform where people show what they can do through real work, get honest feedback on it, and connect with opportunities based on what they have demonstrated."
      />

      <section className="border-t border-line py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading kicker="The problem" lines={["The CV was built for", "a different world."]} />
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {PROBLEMS.map(([t, b], i) => (
              <Reveal key={t} delay={i * 0.08} className="glass edge rounded-card p-7">
                <h3 className="text-xl font-bold">{t}</h3>
                <p className="mt-3 leading-relaxed text-fg-muted">{b}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="surface-paper py-24 sm:py-32">
        <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-2">
          <SectionHeading kicker="The approach" lines={["One connected place", "for proof and progress."]}
            intro="An identity built on evidence. Projects attached to skills. Assessments against open rubrics. Roadmaps that adapt as you add work. Opportunities and employers that read the same evidence you do." />
          <ul className="divide-y divide-line border-y border-line">
            {PRINCIPLES.map(([t, b], i) => (
              <Reveal as="li" key={t} delay={i * 0.06} className="grid grid-cols-[3rem_1fr] gap-4 py-6">
                <span className="font-mono text-sm text-fg-faint">0{i + 1}</span>
                <div>
                  <h3 className="text-lg font-bold">{t}</h3>
                  <p className="mt-1 text-fg-muted">{b}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading kicker="Where we are" lines={["Built in public,", "one phase at a time."]}
            intro="PROOFSPACE is in early development. Here is exactly what exists today and what comes next." />
          <ol className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {phases.map((p, i) => (
              <Reveal as="li" key={p.n} delay={i * 0.05}
                className={`relative rounded-card border p-6 ${p.status === "in-progress" ? "border-volt/60 bg-volt/[0.06]" : "border-line"}`}>
                <div className="flex items-center justify-between font-mono text-xs uppercase tracking-[0.14em]">
                  <span className="text-fg-faint">Phase {p.n}</span>
                  <span className={p.status === "in-progress" ? "text-volt-bright" : p.status === "built" ? "text-ev-verified" : "text-fg-faint"}>
                    {p.status === "in-progress" ? "● In progress" : p.status === "built" ? "✓ Built" : "Planned"}
                  </span>
                </div>
                <h3 className="mt-6 text-xl font-bold">{p.name}</h3>
                <p className="mt-2 text-sm text-fg-muted">{p.items}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <FinalCta />
    </>
  );
}
