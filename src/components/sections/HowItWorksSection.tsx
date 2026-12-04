import { SectionHeading } from "./SectionHeading";
import { HowItWorksTabs } from "./HowItWorksTabs";

export function HowItWorksSection() {
  return (
    <section className="py-28 sm:py-36" aria-labelledby="hiw-title">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading id="hiw-title" kicker="How it works" lines={["One loop.", "Two sides of the table."]}
          intro="People show their work and grow from honest feedback. Employers find them through that same work. Both see the same evidence." />
        <div className="mt-14">
          <HowItWorksTabs />
        </div>
      </div>
    </section>
  );
}
