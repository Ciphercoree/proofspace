import Link from "next/link";
import { BadgeCheck, Building2, FolderGit2, UserCheck } from "lucide-react";
import { formatDate } from "@/components/opportunities/bits";
import type { PublicVerification } from "@/lib/data/public";
import type { VerificationMethod } from "@/lib/db/types";
import { METHOD_LABEL } from "@/lib/verification/labels";

const ICON: Record<VerificationMethod, typeof BadgeCheck> = { github_repo: FolderGit2, human_review: UserCheck, org_credential: Building2 };

/**
 * Public verification records. Each one names its method, issuer, date, evidence
 * and expiry, and says plainly what it does and doesn't establish.
 */
export function VerificationList({ records, username, showProject = true }: { records: PublicVerification[]; username: string; showProject?: boolean }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {records.map((v) => {
        const Icon = ICON[v.method];
        return (
          <li key={v.id} className="glass edge rounded-panel p-5">
            <p className="inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-ev-verified">
              <Icon className="size-3.5" aria-hidden /> {METHOD_LABEL[v.method].label}
            </p>
            <h3 className="mt-2 font-bold leading-snug">
              {v.method === "github_repo" && v.project && showProject ? (
                <>
                  Repository control for{" "}
                  <Link href={`/u/${username}/${v.project.slug}`} className="text-volt-bright underline-offset-4 hover:underline">{v.project.title}</Link>
                </>
              ) : (
                v.title
              )}
            </h3>
            {v.summary && <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-fg-muted">{v.summary}</p>}
            <dl className="mt-3 grid gap-1 text-xs text-fg-muted">
              <div>
                <dt className="inline text-fg-faint">Issued by </dt>
                <dd className="inline">
                  {v.issuer_org ? <Link href={`/orgs/${v.issuer_org.slug}`} className="underline-offset-4 hover:underline">{v.issuer_org.name}</Link> : v.issuer_name ?? "PROOFSPACE"}
                  {v.method === "org_credential" && !v.issuer_org?.verified_at ? " (organisation not verified by PROOFSPACE)" : ""}
                </dd>
              </div>
              {v.skill && v.method !== "human_review" && <div><dt className="inline text-fg-faint">Skill </dt><dd className="inline">{v.skill.name}</dd></div>}
              {v.decided_at && <div><dt className="inline text-fg-faint">Date </dt><dd className="inline">{formatDate(v.decided_at)}</dd></div>}
              <div><dt className="inline text-fg-faint">Expires </dt><dd className="inline">{v.expires_at ? formatDate(v.expires_at) : "No expiry set"}</dd></div>
              {v.evidence_ref && (
                <div>
                  <dt className="inline text-fg-faint">Evidence </dt>
                  <dd className="inline"><a href={v.evidence_ref} target="_blank" rel="noopener noreferrer nofollow" className="break-all underline-offset-4 hover:underline">{v.evidence_ref.replace(/^https:\/\//, "")}</a></dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-fg-faint">{METHOD_LABEL[v.method].means}</p>
          </li>
        );
      })}
    </ul>
  );
}
