import "server-only";
import { site } from "@/lib/site";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { wantsEmail, type EmailSettings } from "./categories";
import { renderEmail } from "./template";

/**
 * Sends notification emails through Resend. Off unless RESEND_API_KEY and
 * EMAIL_FROM are set; in-app notifications work either way. Rows are claimed
 * atomically in the database, so overlapping runs never send twice.
 */
export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

type Claimed = { id: string; user_id: string; kind: string; title: string; body: string | null; href: string | null };

export async function dispatchEmails(limit = 25): Promise<{ sent: number; skipped: number; failed: number }> {
  const out = { sent: 0, skipped: 0, failed: 0 };
  const admin = supabaseAdmin();
  if (!admin || !emailEnabled()) return out;
  const { data } = await admin.rpc("claim_email_batch", { n: limit });
  const rows = (data ?? []) as Claimed[];
  if (!rows.length) return out;

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: settings } = await admin.from("notification_settings").select("*").in("user_id", userIds);
  const byUser = new Map(((settings ?? []) as (EmailSettings & { user_id: string; unsubscribe_token: string })[]).map((s) => [s.user_id, s]));

  for (const n of rows) {
    const s = byUser.get(n.user_id);
    if (!s || !wantsEmail(n.kind, s)) {
      await admin.from("notifications").update({ email_status: "skipped" }).eq("id", n.id);
      out.skipped++;
      continue;
    }
    const { data: u } = await admin.auth.admin.getUserById(n.user_id);
    const to = u.user?.email;
    if (!to || !u.user?.email_confirmed_at) {
      await admin.from("notifications").update({ email_status: "skipped" }).eq("id", n.id);
      out.skipped++;
      continue;
    }
    const unsubscribe = `${site.url}/unsubscribe?t=${s.unsubscribe_token}`;
    const mail = renderEmail(n, site.url, unsubscribe);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": n.id },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        headers: {
          "List-Unsubscribe": `<${site.url}/api/unsubscribe?t=${s.unsubscribe_token}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    }).catch(() => null);
    const ok = Boolean(res?.ok);
    await admin.from("notifications").update({ email_status: ok ? "sent" : "failed" }).eq("id", n.id);
    if (ok) out.sent++;
    else out.failed++;
  }
  return out;
}
