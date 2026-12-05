import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader } from "@/components/dashboard/Panel";
import { SkillGraph } from "@/components/intelligence/SkillGraph";
import { getMyGraph } from "@/lib/data/intelligence";

export const metadata: Metadata = { title: "Skill graph" };

export default function GraphPage() {
  return (
    <>
      <DashHeader
        title="Skill graph"
        intro="Your skills, connected by the projects that use them together and by how skills relate. Hollow nodes are self-reported claims; filled ones are backed by an assessment."
      />
      <Suspense fallback={<DashSkeleton />}>
        <Graph />
      </Suspense>
    </>
  );
}

async function Graph() {
  const data = await getMyGraph();
  if (!data.nodes.length) {
    return (
      <div className="rounded-panel border border-dashed border-line-strong p-10 text-center">
        <p className="text-lg font-semibold">Your graph appears as you add skills.</p>
        <p className="mt-2 text-sm text-fg-muted">Add a few skills, then link them to projects to see how they connect.</p>
        <Link href="/dashboard/skills" className="mt-6 inline-flex rounded-full bg-volt-fill px-5 py-3 text-sm font-semibold text-volt-ink">Add skills</Link>
      </div>
    );
  }
  return <SkillGraph data={data} owner />;
}
