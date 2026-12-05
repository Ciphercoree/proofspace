import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Turns off all notification emails for the holder of an unsubscribe link. */
export async function unsubscribeByToken(token: string | null): Promise<boolean> {
  if (!token || !UUID.test(token)) return false;
  const admin = supabaseAdmin();
  if (!admin) return false;
  const { data } = await admin.from("notification_settings").update({ email_enabled: false }).eq("unsubscribe_token", token).select("user_id");
  return Boolean(data?.length);
}
