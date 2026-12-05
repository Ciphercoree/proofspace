import "server-only";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth/dal";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * For PROOFSPACE staff pages and actions. The role is read from the database on
 * every request (members can't change it: a trigger refuses). Anyone else gets a
 * plain 404, so the area isn't advertised. Returns the service-role client.
 */
export async function requireAdmin() {
  const { user, profile } = await requireMember("/admin");
  const admin = supabaseAdmin();
  if (profile.role !== "admin" || !admin) notFound();
  return { user, profile, admin };
}
