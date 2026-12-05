import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import Stripe from "stripe";
import { billingMode, planForPrice, priceId } from "@/lib/billing/config";
import { subscriptionRow } from "@/lib/billing/sync";
import { wantsEmail, DEFAULT_SETTINGS } from "@/lib/notify/categories";
import { escapeHtml, renderEmail, safePath } from "@/lib/notify/template";
import { assessmentBlock, startOfMonthUtc } from "@/lib/plans";
import { credentialSchema } from "@/lib/validation/credential";
import { projectSchema } from "@/lib/validation/project";
import { fileMatches, parseRepo, rawFileUrl, repoCheckStillApplies } from "@/lib/verification/github";

const ENV = { ...process.env };
afterEach(() => {
  process.env = { ...ENV };
});

describe("billingMode", () => {
  it("is off without both the secret key and the webhook secret", () => {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    expect(billingMode()).toBe("off");
    process.env.STRIPE_SECRET_KEY = "sk_test_abc";
    expect(billingMode()).toBe("off");
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_abc";
    expect(billingMode()).toBe("test");
  });

  it("refuses live keys unless going live is deliberate", () => {
    process.env.STRIPE_SECRET_KEY = "sk_live_abc";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_abc";
    expect(billingMode()).toBe("off");
    process.env.STRIPE_ALLOW_LIVE = "true";
    expect(billingMode()).toBe("live");
  });
});

describe("prices", () => {
  it("only trusts configured price ids, and maps them back to plans", () => {
    process.env.STRIPE_PRICE_PRO_MONTHLY = "price_pro1";
    process.env.STRIPE_PRICE_STUDIO_YEARLY = "price_studio2";
    process.env.STRIPE_PRICE_PRO_YEARLY = "not a price";
    expect(priceId("pro", "month")).toBe("price_pro1");
    expect(priceId("pro", "year")).toBeNull();
    expect(planForPrice("price_studio2")).toBe("studio");
    expect(planForPrice("price_someone_else")).toBeNull();
  });
});

describe("subscriptionRow", () => {
  const USER = "11111111-1111-4111-8111-111111111111";
  const ORG = "22222222-2222-4222-8222-222222222222";
  const plan = (id: string) => (id === "price_pro" ? "pro" : id === "price_studio" ? "studio" : null);
  const sub = (metadata: Record<string, string>, price = "price_pro", quantity = 1) => ({
    id: "sub_1",
    customer: "cus_1",
    status: "active" as const,
    metadata,
    cancel_at_period_end: false,
    livemode: false,
    items: { data: [{ price: { id: price, recurring: { interval: "month" } }, quantity, current_period_end: 1_800_000_000 }] },
  });

  it("records a member's Pro subscription with the period end from the item", () => {
    const row = subscriptionRow(sub({ user_id: USER }), plan)!;
    expect(row.user_id).toBe(USER);
    expect(row.org_id).toBeNull();
    expect(row.plan).toBe("pro");
    expect(row.billing_interval).toBe("month");
    expect(row.current_period_end).toBe(new Date(1_800_000_000_000).toISOString());
  });

  it("records Studio seats as the quantity", () => {
    expect(subscriptionRow(sub({ org_id: ORG }, "price_studio", 7), plan)?.quantity).toBe(7);
  });

  it("ignores prices that aren't ours, bad or ambiguous subjects, and mismatched plans", () => {
    expect(subscriptionRow(sub({ user_id: USER }, "price_other"), plan)).toBeNull();
    expect(subscriptionRow(sub({ user_id: "not-a-uuid" }), plan)).toBeNull();
    expect(subscriptionRow(sub({ user_id: USER, org_id: ORG }), plan)).toBeNull();
    expect(subscriptionRow(sub({ org_id: ORG }, "price_pro"), plan)).toBeNull();
    expect(subscriptionRow(sub({ user_id: USER }, "price_studio"), plan)).toBeNull();
  });
});

describe("Stripe webhook route", () => {
  const SECRET = "whsec_test_secret";
  const upsert = vi.fn(async () => ({ error: null }));

  beforeEach(() => {
    vi.resetModules();
    upsert.mockClear();
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    process.env.STRIPE_WEBHOOK_SECRET = SECRET;
    vi.doMock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => ({ from: () => ({ upsert }) }) }));
  });

  const post = async (payload: object, signature?: string) => {
    const { POST } = await import("@/app/api/stripe/webhook/route");
    const body = JSON.stringify(payload);
    const header = signature ?? Stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
    return POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": header } }));
  };
  const event = (type: string, livemode = false) => ({ id: "evt_1", object: "event", type, livemode, data: { object: { id: "x" } } });

  it("rejects requests without a valid signature", async () => {
    const res = await post(event("invoice.paid"), "t=1,v1=forged");
    expect(res.status).toBe(400);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("accepts signed events and ignores types it doesn't handle", async () => {
    const res = await post(event("invoice.paid"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ignored: "invoice.paid" });
  });

  it("never acts on live events in test mode", async () => {
    const res = await post(event("customer.subscription.updated", true));
    expect(await res.json()).toEqual({ ignored: "mode mismatch" });
    expect(upsert).not.toHaveBeenCalled();
  });
});

describe("notifications", () => {
  it("emails only categories the member left on, and nothing when email is off", () => {
    expect(wantsEmail("message", DEFAULT_SETTINGS)).toBe(true);
    expect(wantsEmail("follow", DEFAULT_SETTINGS)).toBe(false);
    expect(wantsEmail("message", { ...DEFAULT_SETTINGS, email_messages: false })).toBe(false);
    expect(wantsEmail("verification", { ...DEFAULT_SETTINGS, email_enabled: false })).toBe(false);
    expect(wantsEmail("unknown_kind", DEFAULT_SETTINGS)).toBe(false);
  });

  it("links only to our own pages", () => {
    expect(safePath("/dashboard/applications/1")).toBe("/dashboard/applications/1");
    expect(safePath("//evil.example")).toBe("/dashboard/notifications");
    expect(safePath("/\\evil.example")).toBe("/dashboard/notifications");
    expect(safePath("https://evil.example")).toBe("/dashboard/notifications");
    expect(safePath(null)).toBe("/dashboard/notifications");
  });

  it("escapes everything a member wrote and always offers an unsubscribe link", () => {
    expect(escapeHtml(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
    const e = renderEmail({ title: "<script>alert(1)</script> sent a message", body: "Hi & bye", href: "/studio/applications/1" }, "https://proofspace.example", "https://proofspace.example/unsubscribe?t=abc");
    expect(e.html).not.toContain("<script>");
    expect(e.html).toContain("&lt;script&gt;");
    expect(e.html).toContain("https://proofspace.example/unsubscribe?t=abc");
    expect(e.text).toContain("Open: https://proofspace.example/studio/applications/1");
    expect(e.text).toContain("Unsubscribe from all PROOFSPACE emails");
  });
});

describe("repository checks", () => {
  it("parses only plain GitHub repository links", () => {
    expect(parseRepo("https://github.com/ada/demo")).toEqual({ owner: "ada", repo: "demo" });
    expect(parseRepo("https://github.com/ada/demo.git")).toEqual({ owner: "ada", repo: "demo" });
    expect(parseRepo("https://github.com/ada/demo/tree/main")).toBeNull();
    expect(parseRepo("https://gitlab.com/ada/demo")).toBeNull();
    expect(parseRepo("https://github.com/ada/..")).toBeNull();
    expect(parseRepo(null)).toBeNull();
  });

  it("fetches one fixed file from GitHub's raw host", () => {
    expect(rawFileUrl({ owner: "ada", repo: "demo" })).toBe("https://raw.githubusercontent.com/ada/demo/HEAD/proofspace-verification.txt");
  });

  it("needs the exact code, ignoring surrounding whitespace", () => {
    const code = "proofspace-verify-0123456789abcdef0123456789abcdef";
    expect(fileMatches(`${code}\n`, code)).toBe(true);
    expect(fileMatches(`${code} extra`, code)).toBe(false);
    expect(fileMatches("", "")).toBe(false);
  });

  it("stops counting when the project points at another repository", () => {
    expect(repoCheckStillApplies("https://github.com/ada/demo", "https://github.com/Ada/Demo/")).toBe(true);
    expect(repoCheckStillApplies("https://github.com/ada/demo", "https://github.com/ada/other")).toBe(false);
    expect(repoCheckStillApplies("https://github.com/ada/demo", null)).toBe(false);
  });
});

describe("plans", () => {
  it("applies the monthly allowance by plan, then the daily cost guard", () => {
    expect(assessmentBlock("free", 0, 2)).toBeNull();
    expect(assessmentBlock("free", 0, 3)).toMatch(/3 free assessments/);
    expect(assessmentBlock("pro", 0, 3)).toBeNull();
    expect(assessmentBlock("pro", 5, 10)).toMatch(/5 assessments a day/);
    expect(assessmentBlock("pro", 0, 30)).toMatch(/reset on the 1st/);
  });

  it("starts the month at midnight UTC on the 1st", () => {
    expect(startOfMonthUtc(new Date("2026-12-05T10:00:00Z"))).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("credentialSchema", () => {
  const base = { username: "@Ada", title: "Completed the backend track", summary: "", skill_id: "", evidence_ref: "", expires_on: "" };
  it("normalises the username and leaves optional fields empty", () => {
    const c = credentialSchema.parse(base);
    expect(c.username).toBe("ada");
    expect(c.skill_id).toBeNull();
    expect(c.expires_on).toBeNull();
  });
  it("refuses past expiry dates and non-https evidence", () => {
    expect(credentialSchema.safeParse({ ...base, expires_on: "2000-01-01" }).success).toBe(false);
    expect(credentialSchema.safeParse({ ...base, evidence_ref: "http://example.com" }).success).toBe(false);
  });
});

describe("project comments setting", () => {
  it("reads the checkbox: ticked is on, absent is off", () => {
    const base = { title: "Demo", technologies: "" };
    expect(projectSchema.parse({ ...base, allow_comments: "on" }).allow_comments).toBe(true);
    expect(projectSchema.parse(base).allow_comments).toBe(false);
  });
});
