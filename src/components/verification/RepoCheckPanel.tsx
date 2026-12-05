import { BadgeCheck, Copy, ShieldQuestion } from "lucide-react";
import { removeRepoCheck, requestRepoCheck, runRepoCheck } from "@/app/dashboard/projects/verify-actions";
import { Panel } from "@/components/dashboard/Panel";
import { PendingButton } from "@/components/ui/PendingButton";
import type { Verification } from "@/lib/db/types";
import { VERIFY_FILE, parseRepo, repoCheckStillApplies } from "@/lib/verification/github";

const RESULT: Record<string, { tone: "ok" | "bad"; text: string }> = {
  started: { tone: "ok", text: "Your code is ready. Add the file to your repository, then run the check." },
  verified: { tone: "ok", text: "Checked. The file matched, so the repository check is now on this project’s record." },
  nomatch: { tone: "bad", text: `We found ${VERIFY_FILE}, but its contents didn’t match the code exactly.` },
  missing: { tone: "bad", text: `We couldn’t read ${VERIFY_FILE} from the repository’s default branch. Is the repository public, and is the file committed at the top level?` },
  changed: { tone: "bad", text: "The project’s repository link changed since this code was issued. Start a new check." },
  norepo: { tone: "bad", text: "Add a GitHub repository link (https://github.com/owner/repo) in Details first." },
  slow: { tone: "bad", text: "Too many checks in a short time. Please try again later." },
  error: { tone: "bad", text: "Something went wrong on our side. Please try again." },
  removed: { tone: "ok", text: "Record removed." },
};

export function RepoCheckPanel({ projectId, repoUrl, records, result }: { projectId: string; repoUrl: string | null; records: Verification[]; result?: string }) {
  const repo = parseRepo(repoUrl);
  const active = records.find((r) => r.status === "verified" && repoCheckStillApplies(r.evidence_ref, repoUrl));
  const stale = records.find((r) => r.status === "verified" && !repoCheckStillApplies(r.evidence_ref, repoUrl));
  const pending = records.find((r) => r.status === "pending");
  const msg = result ? RESULT[result] : undefined;

  return (
    <section id="repository" className="scroll-mt-28">
      <Panel title="Repository check">
        <p className="text-sm leading-relaxed text-fg-muted">
          Shows that whoever runs this PROOFSPACE account could commit to the linked GitHub repository at the time of the check.
          It doesn’t prove who wrote the code, how good it is, or that the work was done alone, and the public record says so.
        </p>
        {msg && (
          <p role="status" className={`mt-4 rounded-xl border px-4 py-3 text-sm ${msg.tone === "ok" ? "border-volt/40 bg-volt/[0.08]" : "border-danger/40 text-danger"}`}>{msg.text}</p>
        )}

        {active ? (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-ev-verified/40 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-2 text-sm">
              <BadgeCheck className="size-4 text-ev-verified" aria-hidden />
              Checked {active.decided_at ? new Date(active.decided_at).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) : ""} for {repo ? `${repo.owner}/${repo.repo}` : "this repository"}
            </p>
            <form action={removeRepoCheck}>
              <input type="hidden" name="id" value={active.id} />
              <input type="hidden" name="project_id" value={projectId} />
              <PendingButton className="rounded-full border border-line-strong px-4 py-2 text-xs font-semibold hover:border-fg/60">Remove record</PendingButton>
            </form>
          </div>
        ) : pending?.challenge ? (
          <div className="mt-5 space-y-4">
            <ol className="list-decimal space-y-2 pl-5 text-sm text-fg-muted">
              <li>
                In <span className="font-mono text-fg">{pending.evidence_ref?.replace("https://github.com/", "")}</span>, create a file named{" "}
                <span className="font-mono text-fg">{VERIFY_FILE}</span> at the top level of the default branch.
              </li>
              <li>Put exactly this code in it, and nothing else:</li>
            </ol>
            <p className="flex items-center gap-2 rounded-xl border border-line bg-bg-raised px-4 py-3 font-mono text-sm">
              <Copy className="size-4 shrink-0 text-fg-faint" aria-hidden />
              <span className="select-all break-all">{pending.challenge}</span>
            </p>
            <p className="text-xs text-fg-faint">The repository must be public. You can delete the file once the check passes.</p>
            <div className="flex flex-wrap gap-3">
              <form action={runRepoCheck}>
                <input type="hidden" name="id" value={pending.id} />
                <PendingButton pendingLabel="Checking…" className="rounded-full bg-volt-fill px-5 py-3 text-sm font-semibold text-volt-ink">Run the check</PendingButton>
              </form>
              <form action={requestRepoCheck}>
                <input type="hidden" name="project_id" value={projectId} />
                <PendingButton className="rounded-full border border-line-strong px-5 py-3 text-sm font-semibold hover:border-fg/60">Get a new code</PendingButton>
              </form>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            {stale && (
              <p className="mb-4 inline-flex items-center gap-2 text-sm text-warn">
                <ShieldQuestion className="size-4" aria-hidden /> An earlier check was for a different repository link, so it no longer shows.
              </p>
            )}
            {repo ? (
              <form action={requestRepoCheck}>
                <input type="hidden" name="project_id" value={projectId} />
                <PendingButton className="rounded-full bg-volt-fill px-5 py-3 text-sm font-semibold text-volt-ink">Check {repo.owner}/{repo.repo}</PendingButton>
              </form>
            ) : (
              <p className="text-sm text-fg-faint">Add a GitHub repository link in Details to check it.</p>
            )}
          </div>
        )}
      </Panel>
    </section>
  );
}
