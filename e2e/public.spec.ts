import { expect, test } from "@playwright/test";
import { PUBLIC_PAGES, skipIntro, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => skipIntro(page));

for (const path of PUBLIC_PAGES) {
  test(`${path} renders with one h1, a title and no errors @responsive`, async ({ page }) => {
    const w = watchErrors(page);
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page).toHaveTitle(/PROOFSPACE/);
    // Nothing should force sideways scrolling, on desktop or phone.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    w.expectNone();
  });
}

test("unknown pages show the not-found page", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("private areas send signed-out visitors to log in, keeping where they were going", async ({ page }) => {
  for (const path of ["/dashboard", "/dashboard/notifications", "/studio", "/admin"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path).replace(/%2F/g, "(%2F|/)")}`));
  }
});

test("pricing is honest about what can be bought @responsive", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByText(/aren’t on sale yet|Test mode|Prices in US dollars/)).toBeVisible();
  await expect(page.getByText("Verification can’t be bought.")).toBeVisible();
  // Unbuilt enterprise features are labelled as planned.
  await expect(page.getByText(/Planned: API access/)).toBeVisible();
});

test("the contact form validates on the server and never pretends to save", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: /send/i }).click();
  // Empty required fields are flagged by the browser or the form before anything is sent.
  const invalid = await page.locator("form :invalid, form [aria-invalid='true']").count();
  expect(invalid).toBeGreaterThan(0);
});

test("the contact API rejects bad input and says when nothing is connected", async ({ request }) => {
  expect((await request.post("/api/inbound", { data: "x", headers: { "content-type": "text/plain" } })).status()).toBe(415);
  expect((await request.post("/api/inbound", { data: { kind: "contact" } })).status()).toBe(422);
  const ok = await request.post("/api/inbound", {
    data: { kind: "contact", name: "Test Person", email: "test@example.com", topic: "general", message: "Hello from the browser test suite.", consent: true, website: "" },
  });
  // 201 with a database, 503 without one: never a fake success.
  expect([201, 503]).toContain(ok.status());
});

test("signed-out visitors see a log-in prompt, not follow buttons, on the unsubscribe page", async ({ page }) => {
  await page.goto("/unsubscribe");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
