/** Plain, accessible notification emails. Pure, so they can be tested. Every value is escaped. */
export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Only our own relative paths become links; anything else is dropped. */
export function safePath(href: string | null | undefined) {
  return href && /^\/[^/\\]/.test(href) ? href : "/dashboard/notifications";
}

export function renderEmail(n: { title: string; body: string | null; href: string | null }, siteUrl: string, unsubscribeUrl: string) {
  const link = `${siteUrl}${safePath(n.href)}`;
  const settings = `${siteUrl}/dashboard/settings#notifications`;
  const text = [n.title, n.body ?? "", "", `Open: ${link}`, "", `Choose which emails you get: ${settings}`, `Unsubscribe from all PROOFSPACE emails: ${unsubscribeUrl}`]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f3efe6;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0b0f1c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fbf9f4;border-radius:16px;padding:28px">
<tr><td style="font-weight:700;letter-spacing:.04em;font-size:13px;color:#4b5063">PROOFSPACE</td></tr>
<tr><td style="padding-top:16px;font-size:20px;font-weight:700;line-height:1.3">${escapeHtml(n.title)}</td></tr>
${n.body ? `<tr><td style="padding-top:8px;font-size:15px;line-height:1.5;color:#4b5063">${escapeHtml(n.body)}</td></tr>` : ""}
<tr><td style="padding-top:24px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#2f5bff;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:999px">Open in PROOFSPACE</a></td></tr>
<tr><td style="padding-top:28px;font-size:12px;line-height:1.5;color:#7d8192">You get this because of your notification settings. <a href="${escapeHtml(settings)}" style="color:#4b5063">Choose which emails you get</a> or <a href="${escapeHtml(unsubscribeUrl)}" style="color:#4b5063">unsubscribe from all</a>.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: n.title, text, html };
}
