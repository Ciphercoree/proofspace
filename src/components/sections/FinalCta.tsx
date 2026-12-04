import { ArrowRight } from "lucide-react";
import { LineReveal } from "@/components/motion/LineReveal";
import { Reveal } from "@/components/motion/Reveal";
import { LogoMark } from "@/components/ui/Logo";
import { MagneticButton } from "@/components/ui/MagneticButton";

export function FinalCta() {
  return (
    <section className="relative isolate overflow-hidden py-32 sm:py-44" aria-labelledby="cta-title">
      <div aria-hidden className="glow absolute left-1/2 top-1/2 -z-10 size-[50rem] -translate-x-1/2 -translate-y-1/2 opacity-50" />
      <div className="mx-auto flex max-w-5xl flex-col items-center px-5 text-center sm:px-8">
        <Reveal y={10}>
          <LogoMark className="size-14 text-fg" />
        </Reveal>
        <div id="cta-title">
          <LineReveal className="mt-10 text-headline font-bold sm:text-[clamp(2.6rem,6vw,5.5rem)]" lines={["Stop describing.", "Start demonstrating."]} />
        </div>
        <Reveal delay={0.25}>
          <p className="mx-auto mt-7 max-w-xl text-lg text-fg-muted">
            PROOFSPACE is being built in the open. Join early access and help shape the first release.
          </p>
        </Reveal>
        <Reveal delay={0.35}>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <MagneticButton href="/join">
              Get early access <ArrowRight className="size-4" aria-hidden />
            </MagneticButton>
            <MagneticButton href="/about" variant="ghost">Read the mission</MagneticButton>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
