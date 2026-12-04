import { evidence, type EvidenceLevel } from "@/lib/evidence";

/** The node glyph for an evidence level: hollow for claims, filled for evidence, ringed when verified. */
export function EvidenceDot({ level, className = "size-2.5" }: { level: EvidenceLevel; className?: string }) {
  const color = evidence[level].color;
  return (
    <span aria-hidden className={`relative inline-block shrink-0 rounded-full ${className}`}
      style={level === "self" ? { boxShadow: `inset 0 0 0 1.5px ${color}` } : { background: color }}>
      {level === "verified" && (
        <span className="absolute -inset-[3px] rounded-full" style={{ boxShadow: `0 0 0 1px ${color}` }} />
      )}
    </span>
  );
}

export function EvidenceBadge({ level, className = "" }: { level: EvidenceLevel; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-line px-2.5 py-1 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-fg-muted ${className}`}
    >
      <EvidenceDot level={level} className="size-2" />
      {evidence[level].label}
    </span>
  );
}
