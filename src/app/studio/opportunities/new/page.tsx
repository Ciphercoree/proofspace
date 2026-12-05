import type { Metadata } from "next";
import { Suspense } from "react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader } from "@/components/dashboard/Panel";
import { OpportunityForm } from "@/components/studio/forms";
import { getSkillCatalog } from "@/lib/data/catalog";
import { needOrg } from "@/lib/studio-ui";

export const metadata: Metadata = { title: "New opportunity" };

export default function NewOpportunity() {
  return (
    <>
      <DashHeader title="New opportunity" intro="Saved as a draft first. Name the skills it needs so candidates can see, line by line, how well they match." />
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  await needOrg("/studio/opportunities/new");
  const catalog = await getSkillCatalog();
  return <OpportunityForm catalog={catalog} />;
}
