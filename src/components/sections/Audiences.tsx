const WHO = [
  "Students",
  "Career changers",
  "Self-taught developers",
  "Designers",
  "Freelancers",
  "Bootcamp graduates",
  "Experienced professionals",
  "Recruiters",
  "Hiring managers",
  "Open-source maintainers",
  "Organisations",
];

/** A slow marquee of who the platform is for. Decorative duplicate is hidden from screen readers. */
export function Audiences() {
  return (
    <section aria-label="Who PROOFSPACE is for" className="border-y border-line py-6">
      <div className="relative flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
        <div className="marquee flex shrink-0 items-center">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0 items-center">
              {WHO.map((w) => (
                <li key={w} className="flex items-center gap-8 px-4 font-display text-2xl font-semibold tracking-tight text-fg-muted sm:text-3xl">
                  {w}
                  <span className="size-1.5 rounded-full bg-volt-fill" aria-hidden />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
