import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { fieldErrors, inboundSchema } from "@/lib/validation/inbound";

/**
 * POST /api/inbound: contact messages and early-access sign-ups.
 * Validates on the server (never trusting the client), rate-limits per IP,
 * drops bot submissions silently, and stores rows in Supabase.
 */
export async function POST(req: Request) {
  const limit = rateLimit(`inbound:${clientIp(req)}`, 5, 10 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "rate_limited", message: "Too many submissions. Please try again in a few minutes." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }

  if (!req.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ error: "bad_request", message: "Expected JSON." }, { status: 415 });
  }
  const raw = await req.text();
  if (raw.length > 20_000) {
    return NextResponse.json({ error: "too_large", message: "That submission is too large." }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad_request", message: "Invalid JSON." }, { status: 400 });
  }

  // A filled honeypot means a bot: answer like a success so it learns nothing.
  if (body && typeof body === "object" && "website" in body && (body as { website?: unknown }).website) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const parsed = inboundSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid", message: "Please check the highlighted fields.", fields: fieldErrors(parsed.error) },
      { status: 422 },
    );
  }

  const db = supabaseAdmin();
  if (!db) {
    return NextResponse.json(
      {
        error: "not_configured",
        message: "Submissions aren’t connected to a database on this deployment yet, so nothing was saved.",
      },
      { status: 503 },
    );
  }

  const d = parsed.data;
  const row: Record<string, string | null> =
    d.kind === "contact"
      ? { kind: d.kind, name: d.name, email: d.email, topic: d.topic, organization: d.organization || null, message: d.message }
      : { kind: d.kind, name: d.name, email: d.email, role: d.role, plan_interest: d.plan };

  const { error } = await db.from("inbound_messages").insert(row);
  if (error) {
    // Unique (kind, email) for early access: treat a repeat sign-up as success.
    if (error.code === "23505") return NextResponse.json({ ok: true, duplicate: true }, { status: 200 });
    console.error("[inbound] insert failed", { code: error.code });
    return NextResponse.json({ error: "server", message: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
