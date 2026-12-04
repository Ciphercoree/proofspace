import { Reveal } from "@/components/motion/Reveal";
import { OpportunityMatch } from "./OpportunityMatch";
import { SectionHeading } from "./SectionHeading";

const KINDS = ["Internships", "Full-time roles", "Freelance projects", "Open source", "Hackathons", "Competitions", "Mentorship", "Collaborations", "Sponsored challenges"];

export function Opportunities() {
  return (
    <section className="relative border-t border-line py-28 sm:py-36" aria-labelledby="opp-title">
      <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <SectionHeading id="opp-title" kicker="Opportunity discovery" lines={["Matches you can", "actually read."]}
            intro="No black-box score. Every match shows which requirements your evidence covers, which it doesn’t, and what to do about the gap." />
          <Reveal delay={0.2}>
            <ul className="mt-10 flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <li key={k} className="rounded-full border border-line px-3.5 py-1.5 text-sm text-fg-muted">{k}</li>
              ))}
            </ul>
          </Reveal>
        </div>
        <Reveal y={30}>
          <OpportunityMatch />
        </Reveal>
      </div>
    </section>
  );
}
