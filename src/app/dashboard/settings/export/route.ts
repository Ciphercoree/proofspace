import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/** GET: download everything PROOFSPACE stores about the signed-in member, as JSON. */
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = await createClient();
  const [profile, skills, projects, collaborations, follows, comments, reactions, reports, verifications, notificationSettings, notifications, subscriptions] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).single(),
    db.from("user_skills").select("proficiency, evidence_level, is_public, created_at, updated_at, skill:skills(name, slug)").eq("user_id", user.id),
    db.from("projects").select("*, project_skills(skill:skills(name)), project_assets(file_name, mime_type, size_bytes, caption, created_at)").eq("owner_id", user.id),
    db.from("project_collaborators").select("project_id, role, status, invited_at").eq("user_id", user.id),
    db.from("follows").select("follower_id, followee_id, created_at").or(`follower_id.eq.${user.id},followee_id.eq.${user.id}`),
    db.from("project_comments").select("project_id, body, created_at, edited_at, hidden_at").eq("author_id", user.id),
    db.from("project_reactions").select("project_id, kind, created_at").eq("user_id", user.id),
    db.from("reports").select("target_type, target_id, reason, details, status, created_at").eq("reporter_id", user.id),
    db.from("verifications").select("method, status, title, summary, issuer_name, evidence_ref, decided_at, expires_at, revoked_at, revocation_reason, created_at").eq("user_id", user.id),
    db.from("notification_settings").select("email_enabled, email_messages, email_applications, email_invitations, email_verification, email_community").eq("user_id", user.id).maybeSingle(),
    db.from("notifications").select("kind, title, body, read_at, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1000),
    db.from("subscriptions").select("plan, status, billing_interval, current_period_end, cancel_at_period_end").eq("user_id", user.id),
  ]);
  const body = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    profile: profile.data,
    skills: skills.data ?? [],
    projects: projects.data ?? [],
    collaborations: collaborations.data ?? [],
    follows: follows.data ?? [],
    comments: comments.data ?? [],
    reactions: reactions.data ?? [],
    reports: reports.data ?? [],
    verifications: verifications.data ?? [],
    notification_settings: notificationSettings.data,
    notifications: notifications.data ?? [],
    subscriptions: subscriptions.data ?? [],
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="proofspace-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
}
