import Link from "next/link";

/**
 * The proof path: three skill nodes joined into a rising check mark.
 * Claim → work → proof. The last node is "lit", the moment a claim becomes evidence.
 */
export function LogoMark({ className = "", animated = false }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <path
        d="M6 18.5 13 25 26 7"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className={animated ? "[stroke-dasharray:1] [stroke-dashoffset:1] animate-[draw_0.9s_cubic-bezier(.16,1,.3,1)_0.15s_forwards]" : ""}
      />
      <circle cx="6" cy="18.5" r="2.6" fill="var(--bg)" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="13" cy="25" r="2.6" fill="var(--bg)" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="26" cy="7" r="3.6" fill="var(--volt)" />
      <circle cx="26" cy="7" r="5.6" stroke="var(--volt)" strokeOpacity=".45" strokeWidth="1" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="PROOFSPACE home" className={`group inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="size-7 text-fg transition-transform duration-500 ease-out-expo group-hover:-rotate-6" />
      <span className="font-display text-[1.05rem] font-bold tracking-[-0.02em]">
        PROOF<span className="text-fg-muted transition-colors group-hover:text-volt-bright">SPACE</span>
      </span>
    </Link>
  );
}
