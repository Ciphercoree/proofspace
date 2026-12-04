import type { Metadata } from "next";
import { Suspense } from "react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader } from "@/components/dashboard/Panel";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { requireMember } from "@/lib/auth/dal";
import { getSkillCatalog } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "New project" };

export default function NewProjectPage() {
  return (
    <>
      <DashHeader title="New project" intro="Start with a title. Everything else can be added now or later. New projects are saved as drafts." />
      <Suspense fallback={<DashSkeleton />}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  await requireMember("/dashboard/projects/new");
  const catalog = await getSkillCatalog();
  return <ProjectForm catalog={catalog} />;
}
