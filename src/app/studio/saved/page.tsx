import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { toggleSavedCandidate } from "@/app/studio/actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { formatDate } from "@/components/opportunities/bits";
import { Avatar } from "@/components/ui/Avatar";
import { getSavedCandidates } from "@/lib/data/studio";
import { avatarUrl } from "@/lib/supabase/env";
import { needOrg } from "@/lib/studio-ui";

export const metadata: Metadata = { title: "Saved candidates" };

export default function SavedPage() {
  return (
    <>
      <DashHeader title="Saved candidates" intro="People your team saved from talent search. If someone makes their profile private, they leave this list." />
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  const { org } = await needOrg("/studio/saved");
  const saved = await getSavedCandidates(org.id);
  return (
    <Panel title={`${saved.length} saved`}>
      {saved.length ? (
        <ul className="divide-y divide-line">
          {saved.map((s) => (
            <li key={s.user_id} className="flex flex-wrap items-center gap-4 py-4">
              <Avatar name={s.profile!.display_name ?? s.profile!.username} src={avatarUrl(s.profile!.avatar_path)} />
              <div className="min-w-0 flex-1">
                <Link href={`/u/${s.profile!.username}`} target="_blank" className="font-semibold hover:text-volt-bright">{s.profile!.display_name ?? `@${s.profile!.username}`}</Link>
                {s.profile!.headline && <p className="text-sm text-fg-muted">{s.profile!.headline}</p>}
                <p className="text-xs text-fg-faint">Saved {formatDate(s.created_at)}</p>
              </div>
              <form action={toggleSavedCandidate}>
                <input type="hidden" name="user_id" value={s.user_id} />
                <input type="hidden" name="saved" value="1" />
                <button type="submit" className="rounded-full border border-line-strong px-3 py-1.5 text-xs text-fg-muted hover:text-fg">Remove</button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">Nobody saved yet. <Link href="/studio/talent" className="text-volt-bright underline-offset-4 hover:underline">Search for talent</Link>.</p>
      )}
    </Panel>
  );
}
