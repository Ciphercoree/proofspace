import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { removeFollower, unfollow } from "@/app/community/actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { Avatar } from "@/components/ui/Avatar";
import { PendingButton } from "@/components/ui/PendingButton";
import { requireMember } from "@/lib/auth/dal";
import { getFollowGraph, getFollowingFeed, type PersonRow } from "@/lib/data/social";
import { avatarUrl } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Following" };

export default function FollowingPage() {
  return (
    <>
      <DashHeader
        title="Following"
        intro="New work from people you follow, newest first. There are no public follower counts: following is for keeping up with work."
      />
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

function Person({ p, children }: { p: PersonRow; children?: React.ReactNode }) {
  const name = p.display_name ?? `@${p.username}`;
  return (
    <li className="flex items-center gap-3 py-3">
      <Avatar name={name} src={avatarUrl(p.avatar_path)} className="size-9 text-xs" />
      <div className="min-w-0 flex-1 text-sm">
        <Link href={`/u/${p.username}`} className="font-semibold hover:text-volt-bright">{name}</Link>
        {p.headline && <p className="truncate text-fg-muted">{p.headline}</p>}
      </div>
      {children}
    </li>
  );
}

async function Body() {
  const { user } = await requireMember("/dashboard/following");
  const [feed, { following, followers }] = await Promise.all([getFollowingFeed(user.id), getFollowGraph(user.id)]);
  return (
    <div className="grid gap-6">
      <Panel title="New work">
        {feed.length ? (
          <ul className="divide-y divide-line">
            {feed.map((p) => (
              <li key={p.id} className="py-4">
                <Link href={`/u/${p.owner!.username}/${p.slug}`} className="font-semibold hover:text-volt-bright">{p.title}</Link>
                <p className="text-sm text-fg-muted">
                  {p.owner!.display_name ?? `@${p.owner!.username}`}
                  {p.published_at ? ` · ${new Date(p.published_at).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                </p>
                {p.summary && <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{p.summary}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">
            {following.length ? "The people you follow haven’t published anything yet." : <>Follow people from their public profile. <Link href="/talent" className="text-volt-bright underline-offset-4 hover:underline">Browse profiles</Link>.</>}
          </p>
        )}
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={`You follow (${following.length})`}>
          {following.length ? (
            <ul className="divide-y divide-line">
              {following.map(({ person }) => (
                <Person key={person.id} p={person}>
                  <form action={unfollow}>
                    <input type="hidden" name="user_id" value={person.id} />
                    <PendingButton className="rounded-full border border-line-strong px-3 py-1.5 text-xs hover:border-fg/60">Unfollow</PendingButton>
                  </form>
                </Person>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-faint">Nobody yet.</p>
          )}
        </Panel>
        <Panel title={`Following you (${followers.length})`}>
          <p className="mb-3 text-xs text-fg-faint">Only you see this list. Followers with private profiles aren’t listed.</p>
          {followers.length ? (
            <ul className="divide-y divide-line">
              {followers.map(({ person }) => (
                <Person key={person.id} p={person}>
                  <form action={removeFollower}>
                    <input type="hidden" name="user_id" value={person.id} />
                    <PendingButton className="rounded-full border border-line-strong px-3 py-1.5 text-xs hover:border-fg/60">Remove</PendingButton>
                  </form>
                </Person>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-faint">Nobody yet. Only you see this list.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
