"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BadgeCheck, Bell, Briefcase, CreditCard, FolderGit2, LayoutDashboard, Map as MapIcon, Network, Settings, Sparkles, UserRound, Users } from "lucide-react";

const LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/projects", label: "Projects", icon: FolderGit2 },
  { href: "/dashboard/skills", label: "Skills", icon: Sparkles },
  { href: "/dashboard/graph", label: "Skill graph", icon: Network },
  { href: "/dashboard/roadmap", label: "Roadmap", icon: MapIcon },
  { href: "/dashboard/applications", label: "Applications", icon: Briefcase },
  { href: "/dashboard/credentials", label: "Verification", icon: BadgeCheck },
  { href: "/dashboard/following", label: "Following", icon: Users },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
  { href: "/dashboard/billing", label: "Plan", icon: CreditCard },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

/** Reads the URL. Render inside <Suspense> with <DashboardNavView path={null}> as the fallback. */
export function DashboardNav() {
  return <DashboardNavView path={usePathname()} />;
}

export function DashboardNavView({ path }: { path: string | null }) {
  const active = (href: string) =>
    path !== null && (href === "/dashboard" ? path === href : path === href || path.startsWith(href + "/"));
  return (
    <nav aria-label="Dashboard" className="-mx-5 overflow-x-auto px-5 lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex gap-1 lg:flex-col">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={`relative flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm transition-colors ${active(href) ? "text-fg" : "text-fg-muted hover:text-fg"}`}
            >
              {active(href) && (
                <motion.span layoutId="dash-pill" className="absolute inset-0 -z-10 rounded-xl bg-fg/[0.07]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />
              )}
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
