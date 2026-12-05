"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { safePath } from "@/lib/notify/template";
import { createClient } from "@/lib/supabase/server";

const id = z.string().uuid();

/** Marks one notification read and opens what it points to. RLS limits it to the member's own rows. */
export async function openNotification(fd: FormData) {
  await requireMember("/dashboard/notifications");
  const nid = id.safeParse(fd.get("id"));
  if (!nid.success) return;
  const db = await createClient();
  const { data } = await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", nid.data).is("read_at", null).select("href").maybeSingle();
  let href = data?.href as string | null | undefined;
  if (href === undefined) {
    const { data: row } = await db.from("notifications").select("href").eq("id", nid.data).maybeSingle();
    href = row?.href as string | null | undefined;
  }
  redirect(safePath(href));
}

export async function markAllRead() {
  await requireMember("/dashboard/notifications");
  const db = await createClient();
  await db.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  refresh();
}

export async function clearNotification(fd: FormData) {
  await requireMember("/dashboard/notifications");
  const nid = id.safeParse(fd.get("id"));
  if (!nid.success) return;
  const db = await createClient();
  await db.from("notifications").delete().eq("id", nid.data);
  refresh();
}
