"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const id = z.string().uuid();

export async function respondToInvitation(fd: FormData) {
  const { user, profile } = await requireMember();
  const projectId = id.safeParse(fd.get("project_id"));
  if (!projectId.success) return;
  const accept = fd.get("answer") === "accept";
  const db = await createClient();
  const q = db.from("project_collaborators");
  // RLS limits both statements to the signed-in user's own invitation row.
  if (accept) await q.update({ status: "accepted" }).eq("project_id", projectId.data).eq("user_id", user.id);
  else await q.delete().eq("project_id", projectId.data).eq("user_id", user.id);
  if (profile.username) updateTag(`profile:${profile.username}`);
  updateTag("projects");
}
