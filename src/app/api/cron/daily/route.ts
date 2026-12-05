import { timingSafeEqual } from "node:crypto";
import { dispatchEmails } from "@/lib/notify/dispatch";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Daily housekeeping, called by Vercel Cron (see vercel.json) with
 * "Authorization: Bearer $CRON_SECRET". Sends any emails that weren't sent
 * straight away and lowers skill levels whose credentials have expired.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const admin = supabaseAdmin();
  if (!admin) return new Response("Not configured", { status: 503 });
  const emails = await dispatchEmails(100);
  const { data: expired } = await admin.rpc("recompute_expired");
  return Response.json({ emails, expired: expired ?? 0 });
}
