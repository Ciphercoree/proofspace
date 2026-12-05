import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BadgeCheck, Bell, Briefcase, Mail, MessageSquare, UserPlus, Users, X } from "lucide-react";
import { clearNotification, markAllRead, openNotification } from "./actions";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { requireMember } from "@/lib/auth/dal";
import { getNotifications } from "@/lib/data/social";
import type { NotificationKind } from "@/lib/db/types";

export const metadata: Metadata = { title: "Notifications" };

const ICON: Record<NotificationKind, typeof Bell> = {
  message: Mail,
  application_received: Briefcase,
  application_status: Briefcase,
  application_withdrawn: Briefcase,
  opportunity_invite: Mail,
  team_invite: Users,
  project_invite: Users,
  credential_offer: BadgeCheck,
  verification: BadgeCheck,
  follow: UserPlus,
  comment: MessageSquare,
};

function when(d: string) {
  const mins = Math.round((Date.now() - new Date(d).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

export default function NotificationsPage() {
  return (
    <>
      <DashHeader
        title="Notifications"
        intro={<>Messages, application updates, invitations and verification decisions. <Link href="/dashboard/settings#notifications" className="text-volt-bright underline-offset-4 hover:underline">Choose which ones are emailed</Link>.</>}
      >
        <form action={markAllRead}>
          <button type="submit" className="rounded-full border border-line-strong px-5 py-3 text-sm font-semibold hover:border-fg/60">Mark all read</button>
        </form>
      </DashHeader>
      <Suspense fallback={<DashSkeleton />}>
        <Body />
      </Suspense>
    </>
  );
}

async function Body() {
  await requireMember("/dashboard/notifications");
  const items = await getNotifications();
  return (
    <Panel title={items.length ? "Recent" : "Nothing yet"}>
      {items.length ? (
        <ul className="divide-y divide-line">
          {items.map((n) => {
            const Icon = ICON[n.kind] ?? Bell;
            return (
              <li key={n.id} className="flex items-start gap-3 py-3">
                <form action={openNotification} className="min-w-0 flex-1">
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" className="flex w-full items-start gap-3 rounded-xl p-2 text-left hover:bg-fg/[0.04]">
                    <Icon className={`mt-0.5 size-4 shrink-0 ${n.read_at ? "text-fg-faint" : "text-volt-bright"}`} aria-hidden />
                    <span className="min-w-0">
                      <span className={`block text-sm ${n.read_at ? "text-fg-muted" : "font-semibold"}`}>
                        {!n.read_at && <span className="sr-only">Unread: </span>}
                        {n.title}
                      </span>
                      {n.body && <span className="mt-0.5 block truncate text-sm text-fg-muted">{n.body}</span>}
                      <span className="mt-1 block text-xs text-fg-faint">{when(n.created_at)}</span>
                    </span>
                  </button>
                </form>
                <form action={clearNotification}>
                  <input type="hidden" name="id" value={n.id} />
                  <button type="submit" aria-label={`Clear: ${n.title}`} className="mt-2 grid size-8 place-items-center rounded-lg text-fg-faint hover:text-fg">
                    <X className="size-4" aria-hidden />
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">When someone messages you, answers an application, invites you or decides on a verification, it shows up here.</p>
      )}
    </Panel>
  );
}
