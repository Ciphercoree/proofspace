import { Check, X } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { EVIDENCE_LEVELS, evidence } from "@/lib/evidence";
import { SectionHeading } from "./SectionHeading";

const NEVER = [
  "Show a verification badge without a recorded method, issuer and date",
  "Present an AI assessment as a qualification or a guarantee of competence",
  "Rank or filter people by age, gender, ethnicity, religion, disability or other protected characteristics",
  "Invent users, testimonials or results to look bigger than we are",
];
const ALWAYS = [
  "Show the rubric behind every assessment",
  "Let you see, export and delete your data",
  "Explain why an opportunity or a candidate was matched",
  "Keep self-reported claims visibly different from evidence",
];

export function EvidenceLadder() {
  return (
    <section className="surface-paper relative py-28 sm:py-36" aria-labelledby="ladder-title">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          id="ladder-title"
          kicker="The evidence ladder"
          lines={["Four honest words", "instead of one vague badge."]}
          intro="Every skill on PROOFSPACE carries exactly one of these labels, and each one means something specific. The meaning never changes from page to page."
        />

        <ol className="mt-16 grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {EVIDENCE_LEVELS.map((l, i) => (
            <Reveal as="li" key={l} delay={i * 0.08} className="relative bg-bg-raised p-7">
              <div className="flex items-center justify-between">
                <EvidenceDot level={l} className="size-4" />
                <span className="font-mono text-xs text-fg-faint">0{i + 1}</span>
              </div>
              <h3 className="mt-10 text-2xl font-bold tracking-tight">{evidence[l].label}</h3>
              <p className="mt-2 text-sm font-semibold" style={{ color: evidence[l].color }}>
                {evidence[l].summary}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-fg-muted">{evidence[l].detail}</p>
            </Reveal>
          ))}
        </ol>

        <div className="mt-20 grid gap-10 lg:grid-cols-2">
          <Reveal>
            <h3 className="text-xl font-bold">We will never</h3>
            <ul className="mt-5 space-y-3">
              {NEVER.map((t) => (
                <li key={t} className="flex gap-3 text-fg-muted">
                  <X className="mt-1 size-4 shrink-0 text-danger" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.1}>
            <h3 className="text-xl font-bold">We will always</h3>
            <ul className="mt-5 space-y-3">
              {ALWAYS.map((t) => (
                <li key={t} className="flex gap-3 text-fg-muted">
                  <Check className="mt-1 size-4 shrink-0 text-ev-verified" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
