import { ArrowDown, ArrowRight } from "lucide-react";
import { LineReveal } from "@/components/motion/LineReveal";
import { Reveal } from "@/components/motion/Reveal";
import { EvidenceDot } from "@/components/ui/EvidenceBadge";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { SkillConstellation } from "@/components/visuals/SkillConstellation";
import { EVIDENCE_LEVELS, evidence } from "@/lib/evidence";

export function Hero() {
  return (
    <section className="relative isolate flex min-h-[100svh] flex-col overflow-hidden pt-28">
      {/* light sources */}
      <div aria-hidden className="glow absolute -right-40 top-10 -z-10 size-[44rem] opacity-60" />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-64 bg-gradient-to-t from-bg to-transparent"
      />

      <div className="absolute inset-0 -z-10 lg:left-[38%]">
        <SkillConstellation />
      </div>
      {/* On narrow screens the sphere sits behind the copy: a scrim keeps the text readable */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-bg via-bg/75 to-bg/10 lg:hidden" />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 pb-16 sm:px-8">
        <Reveal y={10}>
          <p className="kicker">Proof-of-work for skills</p>
        </Reveal>

        <LineReveal
          as="h1"
          onView={false}
          delay={0.15}
          className="mt-7 max-w-[11ch] text-display font-bold"
          lines={[
            "Your potential.",
            <span key="p" className="relative inline-block text-volt-bright">
              Proven.
            </span>,
          ]}
        />

        <Reveal delay={0.45} y={16}>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-fg-muted sm:text-xl">
            CVs list what people claim. PROOFSPACE shows what they have built. Attach real work to every skill, get
            transparent feedback against open rubrics, and get found for what you can actually do.
          </p>
        </Reveal>

        <Reveal delay={0.6} y={16}>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <MagneticButton href="/join">
              Get early access
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </MagneticButton>
            <MagneticButton href="/how-it-works" variant="ghost">
              See how it works
            </MagneticButton>
          </div>
        </Reveal>

        <Reveal delay={0.8} y={10}>
          <ul aria-label="Evidence levels shown in the constellation" className="mt-14 flex flex-wrap gap-x-6 gap-y-3">
            {EVIDENCE_LEVELS.map((l) => (
              <li key={l} className="flex items-center gap-2.5 text-sm text-fg-muted">
                <EvidenceDot level={l} />
                {evidence[l].label}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>

      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 pb-8 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-fg-faint sm:px-8">
        <span className="flex items-center gap-2">
          <ArrowDown className="size-3.5 animate-bounce" aria-hidden /> Scroll
        </span>
        <span className="hidden sm:block">Every skill, backed by work</span>
      </div>
    </section>
  );
}
