import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/admin";

export const metadata: Metadata = { title: { default: "Moderation", template: "%s · Moderation · PROOFSPACE" }, robots: { index: false } };

const LINKS = [
  { href: "/admin", label: "Reports" },
  { href: "/admin/reviews", label: "Human reviews" },
  { href: "/admin/organizations", label: "Organisations" },
];

/** Nothing about this area, nav or page, is rendered until the admin check has passed. */
async function AdminGate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
    <nav aria-label="Moderation" className="mb-10 flex flex-wrap gap-2">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className="rounded-full border border-line px-4 py-2 text-sm text-fg-muted hover:border-line-strong hover:text-fg">{l.label}</Link>
      ))}
    </nav>
    {children}
    </>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto min-h-[100svh] max-w-6xl px-5 pb-24 pt-28 sm:px-8">
      <Suspense fallback={null}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}
