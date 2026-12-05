import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { hideComment, resolveReport, unpublishProject } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { PendingButton } from "@/components/ui/PendingButton";
import { requireAdmin } from "@/lib/auth/admin";
import { REPORT_REASONS } from "@/lib/community";
import type { ReportReason, ReportTarget } from "@/lib/db/types";

export const metadata: Metadata = { title: "Reports" };

type Report = { id: string; target_type: ReportTarget; target_id: string; reason: ReportReason; details: string | null; created_at: string };
type Target = { label: string; href: string | null; body?: string; projectId?: string };

export default function ReportsPage() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Gated />
    </Suspense>
  );
}

/** The heading renders only after the admin check, so nothing here reaches the static shell. */
async function Gated() {
  await requireAdmin();
  return (
    <>
      <DashHeader title="Reports" intro="Open reports, oldest first. Reporters aren’t shown here, and reported people are never told who reported them." />
      <Body />
    </>
  );
}

async function Body() {
  const { admin } = await requireAdmin();
  const { data } = await admin.from("reports").select("id, target_type, target_id, reason, details, created_at").eq("status", "open").order("created_at").limit(100);
  const reports = (data ?? []) as Report[];
  const ids = (t: ReportTarget) => [...new Set(reports.filter((r) => r.target_type === t).map((r) => r.target_id))];

  const [profiles, projects, comments, opps, orgs] = await Promise.all([
    ids("profile").length ? admin.from("profiles").select("id, username, display_name").in("id", ids("profile")) : { data: [] },
    ids("project").length ? admin.from("projects").select("id, title, slug, status, owner:profiles(username)").in("id", ids("project")) : { data: [] },
    ids("comment").length
      ? admin.from("project_comments").select("id, body, hidden_at, project:projects(id, title, slug, owner:profiles(username))").in("id", ids("comment"))
      : { data: [] },
    ids("opportunity").length ? admin.from("opportunities").select("id, title").in("id", ids("opportunity")) : { data: [] },
    ids("organization").length ? admin.from("organizations").select("id, name, slug").in("id", ids("organization")) : { data: [] },
  ]);
  const targets = new Map<string, Target>();
  for (const p of (profiles.data ?? []) as { id: string; username: string; display_name: string | null }[])
    targets.set(p.id, { label: `${p.display_name ?? ""} @${p.username}`, href: `/u/${p.username}` });
  for (const p of (projects.data ?? []) as unknown as { id: string; title: string; slug: string; status: string; owner: { username: string } | null }[])
    targets.set(p.id, { label: `${p.title}${p.status === "draft" ? " (draft)" : ""}`, href: p.owner ? `/u/${p.owner.username}/${p.slug}` : null, projectId: p.id });
  for (const c of (comments.data ?? []) as unknown as { id: string; body: string; hidden_at: string | null; project: { id: string; title: string; slug: string; owner: { username: string } | null } | null }[])
    targets.set(c.id, { label: `Comment on ${c.project?.title ?? "a project"}${c.hidden_at ? " (already hidden)" : ""}`, href: c.project?.owner ? `/u/${c.project.owner.username}/${c.project.slug}#comments` : null, body: c.body });
  for (const o of (opps.data ?? []) as { id: string; title: string }[]) targets.set(o.id, { label: o.title, href: `/opportunities/${o.id}` });
  for (const o of (orgs.data ?? []) as { id: string; name: string; slug: string }[]) targets.set(o.id, { label: o.name, href: `/orgs/${o.slug}` });

  if (!reports.length) return <Panel title="Nothing open"><p className="text-sm text-fg-muted">No open reports.</p></Panel>;

  return (
    <ul className="grid gap-4">
      {reports.map((r) => {
        const t = targets.get(r.target_id);
        return (
          <li key={r.id} className="glass edge rounded-panel p-5">
            <p className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-fg-faint">{r.target_type} · {formatDate(r.created_at)}</p>
            <p className="mt-1 font-semibold">
              {t?.href ? <Link href={t.href} target="_blank" className="hover:text-volt-bright">{t.label}</Link> : t?.label ?? "Deleted since it was reported"}
            </p>
            {t?.body && <blockquote className="mt-2 whitespace-pre-line border-l-2 border-line pl-3 text-sm text-fg-muted">{t.body}</blockquote>}
            <p className="mt-3 text-sm"><span className="text-fg-faint">Reason:</span> {REPORT_REASONS[r.reason]}</p>
            {r.details && <p className="mt-1 whitespace-pre-line text-sm text-fg-muted">{r.details}</p>}

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <form action={resolveReport} className="grid gap-2">
                <input type="hidden" name="id" value={r.id} />
                <input name="resolution" maxLength={1000} placeholder="Note (optional, kept with the report)" className="field !py-2.5 text-sm" />
                <div className="flex gap-2">
                  <PendingButton name="status" value="actioned" className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold hover:border-fg/60">Mark actioned</PendingButton>
                  <PendingButton name="status" value="dismissed" className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold hover:border-fg/60">Dismiss</PendingButton>
                </div>
              </form>
              {r.target_type === "comment" && t && (
                <form action={hideComment} className="grid gap-2">
                  <input type="hidden" name="report_id" value={r.id} />
                  <input type="hidden" name="comment_id" value={r.target_id} />
                  <input name="reason" required minLength={3} maxLength={300} placeholder="Why it’s hidden" className="field !py-2.5 text-sm" />
                  <div><PendingButton className="rounded-full border border-danger/50 px-4 py-2 text-xs font-semibold text-danger hover:bg-danger/10">Hide comment</PendingButton></div>
                </form>
              )}
              {r.target_type === "project" && t?.projectId && (
                <form action={unpublishProject} className="grid gap-2">
                  <input type="hidden" name="project_id" value={t.projectId} />
                  <input name="reason" required minLength={3} maxLength={300} placeholder="Why it’s unpublished" className="field !py-2.5 text-sm" />
                  <div><PendingButton className="rounded-full border border-danger/50 px-4 py-2 text-xs font-semibold text-danger hover:bg-danger/10">Unpublish project</PendingButton></div>
                </form>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
