import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { Reveal } from "@/components/motion/Reveal";
import { EvidenceLadder } from "@/components/sections/EvidenceLadder";
import { HowItWorksTabs } from "@/components/sections/HowItWorksTabs";
import { SectionHeading } from "@/components/sections/SectionHeading";
import { Accordion } from "@/components/ui/Accordion";

export const metadata: Metadata = {
  title: "How it works",
  description: "How PROOFSPACE works for individuals and employers: evidence, open assessment rubrics, explainable matching.",
};

const RUBRIC = [
  { c: "Problem framing", d: "Is the goal of the work clear, and are the constraints stated?" },
  { c: "Technical execution", d: "Does the work function, and is it built in a sound, maintainable way?" },
  { c: "Quality practices", d: "Testing, accessibility, documentation: whatever the skill calls for." },
  { c: "Decision-making", d: "Are trade-offs explained? Would another practitioner follow the reasoning?" },
];

const FAQ = [
  {
    q: "Is an AI assessment a qualification?",
    a: "No. An AI assessment is structured feedback on submitted evidence, scored against a rubric you can read. It is labelled “AI-assessed” everywhere it appears, and it is never presented as a credential or as proof of professional competence.",
  },
  {
    q: "What does “verified” mean exactly?",
    a: "That a specific fact was independently confirmed, such as that you own a repository or that an organisation issued you a credential. Every verification record shows the method, the issuer, the date and, where relevant, when it expires or was revoked. A skill is never “verified” just because a score was high.",
  },
  {
    q: "Which AI model does the assessment use?",
    a: "The assessment engine is provider-independent: rubrics and evidence go through one interface, so the underlying model can change without changing how assessments work or how they are labelled. Each assessment records which engine produced it.",
  },
  {
    q: "Can employers see everything on my profile?",
    a: "No. You decide what is public. Private projects, drafts and personal details stay private unless you share them, and employer access is checked on the server, not just hidden in the interface.",
  },
  {
    q: "How do you prevent biased matching?",
    a: "Matching uses skills and evidence only. Protected characteristics such as age, gender, ethnicity, religion and disability are never used to rank or filter people, and every match explains which requirements it is based on.",
  },
  {
    q: "When can I sign up?",
    a: "Accounts arrive in the next development phase. Join early access and we’ll let you know when they open.",
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHeader
        kicker="How it works"
        lines={["Show the work.", "Read the evidence."]}
        intro="PROOFSPACE connects four things: what you can do, the work that proves it, honest feedback on that work, and the opportunities it opens up."
      >
        <div className="mt-14">
          <HowItWorksTabs />
        </div>
      </PageHeader>

      <EvidenceLadder />

      <section className="py-24 sm:py-32">
        <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
          <SectionHeading
            kicker="Open assessment"
            lines={["Every score comes", "with its reasons."]}
            intro="Each skill has a published rubric. An assessment reports a score for every criterion, quotes the evidence it relied on, names what is missing and suggests what to practise next."
          />
          <Reveal y={30}>
            <div className="glass edge rounded-panel p-6 sm:p-8">
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-fg-faint">Rubric structure · example</p>
              <ol className="mt-5 space-y-4">
                {RUBRIC.map((r, i) => (
                  <li key={r.c} className="grid grid-cols-[2rem_1fr] gap-3">
                    <span className="font-mono text-sm text-volt-bright">{i + 1}.</span>
                    <div>
                      <p className="font-semibold">{r.c}</p>
                      <p className="text-sm text-fg-muted">{r.d}</p>
                      <div className="mt-2 flex gap-1" role="img" aria-label="Scored from 0 to 4">
                        {[0, 1, 2, 3].map((k) => (
                          <span key={k} className="h-1.5 w-8 rounded-full bg-fg/10" />
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-6 border-t border-line pt-4 text-sm text-fg-muted">
                Each criterion is scored 0–4 with a written justification. Assessments are labelled as automated, and they
                can be escalated to a human reviewer.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-t border-line py-24 sm:py-32">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.6fr]">
          <SectionHeading kicker="Questions" lines={["Straight answers."]} />
          <Accordion items={FAQ} />
        </div>
      </section>
    </>
  );
}
