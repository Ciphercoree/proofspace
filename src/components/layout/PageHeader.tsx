import { LineReveal } from "@/components/motion/LineReveal";
import { Reveal } from "@/components/motion/Reveal";

export function PageHeader({
  kicker,
  lines,
  intro,
  children,
}: {
  kicker: string;
  lines: React.ReactNode[];
  intro?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="relative isolate overflow-hidden pb-16 pt-40 sm:pb-20 sm:pt-48">
      <div aria-hidden className="glow absolute -right-32 -top-32 -z-10 size-[36rem] opacity-40" />
      <div aria-hidden className="dotgrid absolute inset-0 -z-20 opacity-40 [mask-image:radial-gradient(ellipse_at_top_right,#000,transparent_65%)]" />
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal y={10}>
          <p className="kicker">{kicker}</p>
        </Reveal>
        <LineReveal as="h1" onView={false} delay={0.1} className="mt-6 max-w-5xl text-[clamp(2.6rem,6.4vw,6rem)] font-bold leading-[0.95] tracking-[-0.04em]" lines={lines} />
        {intro && (
          <Reveal delay={0.3}>
            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-fg-muted sm:text-xl">{intro}</p>
          </Reveal>
        )}
        {children}
      </div>
    </header>
  );
}
