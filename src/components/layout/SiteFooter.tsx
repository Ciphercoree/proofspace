import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";
import { footerLinks, site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-line bg-bg-sunken">
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-20 sm:px-8">
        <div className="grid gap-14 lg:grid-cols-[1.4fr_2fr]">
          <div>
            <LogoMark className="size-10 text-fg" />
            <p className="mt-6 max-w-sm text-fg-muted">
              A proof-of-work platform for skills. Show what you can do, understand what to learn next, and find work
              that fits what you have demonstrated.
            </p>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.14em] text-fg-muted">
              <span className="size-1.5 rounded-full bg-warn" aria-hidden />
              In development · Phase 4 of 6
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {Object.entries(footerLinks).map(([group, links]) => (
              <div key={group}>
                <h2 className="font-mono text-[0.7rem] uppercase tracking-[0.16em] text-fg-faint">{group}</h2>
                <ul className="mt-4 space-y-2.5">
                  {links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-sm text-fg-muted transition-colors hover:text-fg">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <p
          aria-hidden
          className="pointer-events-none mt-20 select-none bg-gradient-to-b from-fg/[0.14] to-transparent bg-clip-text text-center font-display text-[clamp(4rem,17vw,15rem)] font-bold leading-[0.8] tracking-[-0.06em] text-transparent"
        >
          PROOFSPACE
        </p>

        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6 text-xs text-fg-faint sm:flex-row sm:items-center sm:justify-between">
          <p>
            {site.tagline} Project 02 of the 10-website journey by{" "}
            <a href={site.github} className="underline-offset-4 hover:text-fg hover:underline">
              Ciphercore
            </a>
            .
          </p>
          <p className="font-mono">No tracking cookies. No ads.</p>
        </div>
      </div>
    </footer>
  );
}
