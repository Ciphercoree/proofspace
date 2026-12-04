import { Eye, Scale, Search, ShieldCheck } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { SectionHeading } from "./SectionHeading";

const POINTS = [
  { icon: Search, title: "Search by what people have shown", body: "Filter by skill and by evidence level. Find the self-taught developer whose CV would never have reached you." },
  { icon: Eye, title: "Look at the work itself", body: "Open the repository, the demo, the design file. See the rubric and the scores behind every assessment." },
  { icon: Scale, title: "Fairness built into the search", body: "Protected characteristics are never used to rank or filter. Every recommendation explains itself." },
  { icon: ShieldCheck, title: "Respect for candidates’ privacy", body: "You see what people choose to make public. Private details stay private until they decide to share them." },
];

export function Employers() {
  return (
    <section className="surface-paper py-28 sm:py-36" aria-labelledby="emp-title">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading id="emp-title" kicker="Employer Studio" lines={["Hire for demonstrated", "ability, not keywords."]} />
          <Reveal delay={0.15}>
            <MagneticButton href="/contact?topic=employer" variant="paper">Talk to us about hiring</MagneticButton>
          </Reveal>
        </div>
        <div className="mt-16 grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2">
          {POINTS.map(({ icon: Icon, title, body }, i) => (
            <Reveal key={title} delay={i * 0.06} className="group bg-bg-raised p-8 transition-colors hover:bg-bg">
              <span className="grid size-11 place-items-center rounded-2xl bg-volt/10 text-volt transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                <Icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-8 text-xl font-bold tracking-tight">{title}</h3>
              <p className="mt-2 max-w-md leading-relaxed text-fg-muted">{body}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
