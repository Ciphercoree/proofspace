"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BadgeCheck, Bookmark, Building2, Columns3, CreditCard, LayoutDashboard, Megaphone, UserSearch } from "lucide-react";

const LINKS = [
  { href: "/studio", label: "Overview", icon: LayoutDashboard },
  { href: "/studio/opportunities", label: "Opportunities", icon: Megaphone },
  { href: "/studio/pipeline", label: "Pipeline", icon: Columns3 },
  { href: "/studio/talent", label: "Find talent", icon: UserSearch },
  { href: "/studio/saved", label: "Saved candidates", icon: Bookmark },
  { href: "/studio/credentials", label: "Credentials", icon: BadgeCheck },
  { href: "/studio/organization", label: "Organisation", icon: Building2 },
  { href: "/studio/billing", label: "Plan and seats", icon: CreditCard },
];

/** Reads the URL. Render inside <Suspense> with <StudioNavView path={null}> as the fallback. */
export function StudioNav() {
  return <StudioNavView path={usePathname()} />;
}

export function StudioNavView({ path }: { path: string | null }) {
  const active = (href: string) =>
    path !== null &&
    (href === "/studio" ? path === href : path === href || path.startsWith(href + "/") || (href === "/studio/pipeline" && path.startsWith("/studio/applications")));
  return (
    <nav aria-label="Employer Studio" className="-mx-5 overflow-x-auto px-5 lg:mx-0 lg:overflow-visible lg:px-0">
      <p className="mb-3 hidden font-mono text-[0.65rem] uppercase tracking-[0.18em] text-fg-faint lg:block">Employer Studio</p>
      <ul className="flex gap-1 lg:flex-col">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={`relative flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm transition-colors ${active(href) ? "text-fg" : "text-fg-muted hover:text-fg"}`}
            >
              {active(href) && (
                <motion.span layoutId="studio-pill" className="absolute inset-0 -z-10 rounded-xl bg-fg/[0.07]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />
              )}
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/dashboard" className="mt-6 hidden text-sm text-fg-faint hover:text-fg lg:block">← Member dashboard</Link>
    </nav>
  );
}
