import { SectionHeading } from "./SectionHeading";
import { SkillGraphDemo } from "./SkillGraphDemo";
import { Reveal } from "@/components/motion/Reveal";

export function GraphSection() {
  return (
    <section className="relative overflow-x-clip py-28 sm:py-36" aria-labelledby="graph-title">
      <div aria-hidden className="glow absolute left-1/2 top-1/3 -z-10 size-[40rem] -translate-x-1/2 opacity-25" />
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          id="graph-title"
          kicker="The living skill graph"
          lines={["See a person’s abilities", "the way they connect."]}
          intro="A profile is a map, not a list. Skills link to the projects that prove them and to the skills they build on. Dashed links lead to claims that have no evidence yet. Choose any skill to see what backs it up."
        />
        <Reveal className="mt-14" y={30}>
          <SkillGraphDemo />
        </Reveal>
      </div>
    </section>
  );
}
