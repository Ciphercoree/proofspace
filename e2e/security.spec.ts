import { expect, test } from "@playwright/test";

test("security headers are sent on every page", async ({ request }) => {
  for (const path of ["/", "/login", "/u/someone"]) {
    const h = (await request.get(path)).headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["content-security-policy"]).toContain("object-src 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["strict-transport-security"]).toContain("max-age=");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["x-powered-by"]).toBeUndefined();
  }
});

test("server endpoints refuse requests without the right credentials", async ({ request }) => {
  expect((await request.get("/api/cron/daily")).status()).toBe(401);
  expect((await request.get("/api/cron/daily", { headers: { authorization: "Bearer guess" } })).status()).toBe(401);
  // Without a valid Stripe signature the webhook never reads the body (503 when billing is off, 400 when on).
  expect([400, 503]).toContain((await request.post("/api/stripe/webhook", { data: { type: "customer.subscription.updated" } })).status());
  expect((await request.post("/api/unsubscribe?t=not-a-token")).status()).toBe(400);
});

test("post-login redirects stay on this site", async ({ page }) => {
  for (const next of ["https://evil.example", "//evil.example", "/\t/evil.example", "/\\evil.example"]) {
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    // The form drops unsafe destinations, and the server checks again before redirecting.
    await expect(page.locator('#main input[name="next"]')).toHaveValue("/dashboard");
  }
  await page.goto(`/login?next=${encodeURIComponent("/studio/talent")}`);
  await expect(page.locator('#main input[name="next"]')).toHaveValue("/studio/talent");
});

test("robots.txt keeps private areas out of search engines", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  for (const p of ["/dashboard", "/studio", "/admin", "/api/"]) expect(body).toContain(`Disallow: ${p}`);
});
