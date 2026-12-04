import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardNav, DashboardNavView } from "@/components/dashboard/DashboardNav";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · Dashboard · PROOFSPACE" }, robots: { index: false } };

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="mx-auto grid min-h-[100svh] max-w-7xl gap-8 px-5 pb-24 pt-28 sm:px-8 lg:grid-cols-[13rem_1fr] lg:gap-12">
      <aside className="lg:sticky lg:top-28 lg:self-start">
        <Suspense fallback={<DashboardNavView path={null} />}>
          <DashboardNav />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
