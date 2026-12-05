import Link from "next/link";
import { Ban, UserCheck, UserPlus } from "lucide-react";
import { block, follow, unblock, unfollow } from "@/app/community/actions";
import { ReportForm } from "@/components/community/ReportForm";
import { PendingButton } from "@/components/ui/PendingButton";
import { getProfile, getUser } from "@/lib/auth/dal";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/** Follow, block and report for a signed-in visitor. Reads the session, so it renders inside Suspense. */
export async function ProfileActions({ profileId, username }: { profileId: string; username: string }) {
  if (!supabaseConfigured) return null;
  const user = await getUser();
  if (!user) {
    return (
      <p className="mt-5 text-sm text-fg-faint">
        <Link href={`/login?next=/u/${username}`} className="text-volt-bright underline-offset-4 hover:underline">Log in</Link> to follow {username}’s work.
      </p>
    );
  }
  if (user.id === profileId) {
    return (
      <p className="mt-5 text-sm">
        <Link href="/dashboard/profile" className="text-volt-bright underline-offset-4 hover:underline">Edit your profile</Link>
      </p>
    );
  }
  const me = await getProfile();
  if (!me?.onboarded_at) return null;
  const db = await createClient();
  const [{ data: f }, { data: b }] = await Promise.all([
    db.from("follows").select("followee_id").eq("follower_id", user.id).eq("followee_id", profileId).maybeSingle(),
    db.from("blocks").select("blocked_id").eq("blocker_id", user.id).eq("blocked_id", profileId).maybeSingle(),
  ]);
  const following = Boolean(f);
  const blocked = Boolean(b);

  return (
    <div className="mt-5 flex flex-wrap items-start gap-4">
      {blocked ? (
        <form action={unblock}>
          <input type="hidden" name="user_id" value={profileId} />
          <PendingButton className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm hover:border-fg/60">
            <Ban className="size-4" aria-hidden /> Blocked · Unblock
          </PendingButton>
        </form>
      ) : (
        <form action={following ? unfollow : follow}>
          <input type="hidden" name="user_id" value={profileId} />
          <PendingButton
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${following ? "border border-line-strong hover:border-fg/60" : "bg-volt text-volt-ink"}`}
          >
            {following ? <UserCheck className="size-4" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
            {following ? "Unfollow" : "Follow"}
          </PendingButton>
        </form>
      )}
      <details className="relative">
        <summary className="cursor-pointer list-none rounded-full px-3 py-2 text-sm text-fg-muted hover:text-fg">More</summary>
        <div className="mt-2 grid gap-3 rounded-2xl border border-line bg-bg-raised p-4">
          {!blocked && (
            <form action={block}>
              <input type="hidden" name="user_id" value={profileId} />
              <PendingButton className="inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
                <Ban className="size-4" aria-hidden /> Block @{username}
              </PendingButton>
              <p className="mt-1 text-xs text-fg-faint">They won’t be able to follow you or comment on or react to your work. They aren’t told.</p>
            </form>
          )}
          <ReportForm targetType="profile" targetId={profileId} label={`Report @${username}`} />
        </div>
      </details>
    </div>
  );
}
