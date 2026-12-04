import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { getProfile, requireUser } from "@/lib/auth/dal";
import { getSkillCatalog } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Set up your profile", robots: { index: false } };

export default function OnboardingPage() {
  return (
    <section className="mx-auto min-h-[100svh] max-w-3xl px-5 pb-24 pt-32 sm:px-8">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-panel bg-fg/[0.04]" />}>
        <Onboarding />
      </Suspense>
    </section>
  );
}

async function Onboarding() {
  await requireUser("/onboarding");
  const profile = await getProfile();
  if (profile?.onboarded_at) redirect("/dashboard");
  const catalog = await getSkillCatalog();
  return <OnboardingFlow catalog={catalog} defaultName={profile?.display_name ?? ""} />;
}
