import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/** GET: download everything PROOFSPACE stores about the signed-in member, as JSON. */
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = await createClient();
  const [profile, skills, projects, collaborations] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).single(),
    db.from("user_skills").select("proficiency, evidence_level, is_public, created_at, updated_at, skill:skills(name, slug)").eq("user_id", user.id),
    db.from("projects").select("*, project_skills(skill:skills(name)), project_assets(file_name, mime_type, size_bytes, caption, created_at)").eq("owner_id", user.id),
    db.from("project_collaborators").select("project_id, role, status, invited_at").eq("user_id", user.id),
  ]);
  const body = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    profile: profile.data,
    skills: skills.data ?? [],
    projects: projects.data ?? [],
    collaborations: collaborations.data ?? [],
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="proofspace-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
}
