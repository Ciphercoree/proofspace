/* eslint-disable @next/next/no-img-element -- avatars come from Supabase storage; sizes are tiny */

/** A user avatar, falling back to initials on a tinted disc. */
export function Avatar({ name, src, className = "size-10" }: { name: string; src?: string | null; className?: string }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?";
  if (src) {
    return <img src={src} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-volt/20 font-display text-[0.8em] font-bold text-volt-bright ${className}`}>
      {initials}
    </span>
  );
}
