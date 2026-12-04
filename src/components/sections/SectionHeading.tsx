import { LineReveal } from "@/components/motion/LineReveal";
import { Reveal } from "@/components/motion/Reveal";

export function SectionHeading({
  kicker,
  lines,
  intro,
  className = "",
  id,
}: {
  kicker: string;
  lines: React.ReactNode[];
  intro?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={`max-w-3xl ${className}`}>
      <Reveal y={10}>
        <p className="kicker">{kicker}</p>
      </Reveal>
      <div id={id}>
        <LineReveal className="mt-6 text-headline font-bold" lines={lines} />
      </div>
      {intro && (
        <Reveal delay={0.2}>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-fg-muted">{intro}</p>
        </Reveal>
      )}
    </div>
  );
}
