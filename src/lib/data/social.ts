import "server-only";
import { cache } from "react";
import type { Notification, NotificationSettings } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Notifications, follows and blocks for the signed-in member. Every query runs
 * as that member, so RLS limits it to rows they're a party to.
 */

export async function getNotifications(limit = 60): Promise<Notification[]> {
  const db = await createClient();
  const { data } = await db
    .from("notifications")
    .select("id, user_id, actor_id, kind, title, body, href, read_at, email_status, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as Notification[];
}

export const getUnreadCount = cache(async (): Promise<number> => {
  const db = await createClient();
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
});

export async function getNotificationSettings(userId: string): Promise<NotificationSettings | null> {
  const db = await createClient();
  const { data } = await db
    .from("notification_settings")
    .select("user_id, email_enabled, email_messages, email_applications, email_invitations, email_verification, email_community")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as NotificationSettings | null) ?? null;
}

export type PersonRow = { id: string; username: string | null; display_name: string | null; avatar_path: string | null; headline: string | null };

const PERSON = "id, username, display_name, avatar_path, headline";

export type BlockedRow = { id: string; username: string | null; display_name: string | null; avatar_path: string | null; blocked_at: string };

export async function getBlocked(): Promise<BlockedRow[]> {
  const db = await createClient();
  const { data } = await db.rpc("my_blocked");
  return (data ?? []) as BlockedRow[];
}

/** Who the member follows and who follows them. Private profiles drop out of the join (RLS), as they should. */
export async function getFollowGraph(userId: string) {
  const db = await createClient();
  const [following, followers] = await Promise.all([
    db.from("follows").select(`created_at, person:profiles!follows_followee_id_fkey(${PERSON})`).eq("follower_id", userId).order("created_at", { ascending: false }),
    db.from("follows").select(`created_at, person:profiles!follows_follower_id_fkey(${PERSON})`).eq("followee_id", userId).order("created_at", { ascending: false }),
  ]);
  type Row = { created_at: string; person: PersonRow | null };
  const clean = (rows: unknown) => ((rows ?? []) as Row[]).filter((r): r is { created_at: string; person: PersonRow } => Boolean(r.person));
  return { following: clean(following.data), followers: clean(followers.data) };
}

/** Recently published work from people the member follows. Newest first; no ranking. */
export async function getFollowingFeed(userId: string) {
  const db = await createClient();
  const { data: f } = await db.from("follows").select("followee_id").eq("follower_id", userId).limit(500);
  const ids = ((f ?? []) as { followee_id: string }[]).map((r) => r.followee_id);
  if (!ids.length) return [];
  const { data } = await db
    .from("projects")
    .select("id, slug, title, summary, published_at, owner:profiles(username, display_name, avatar_path)")
    .in("owner_id", ids)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(30);
  return ((data ?? []) as unknown as {
    id: string; slug: string; title: string; summary: string | null; published_at: string | null;
    owner: { username: string; display_name: string | null; avatar_path: string | null } | null;
  }[]).filter((p) => p.owner);
}
