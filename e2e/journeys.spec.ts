import { randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { skipIntro } from "./helpers";

/**
 * The 11 critical journeys, end to end, against a real Supabase project.
 *
 * It runs only when E2E_JOURNEYS=1 and the Supabase keys are in .env.local:
 *   E2E_JOURNEYS=1 npm run e2e -- e2e/journeys.spec.ts --project=desktop
 * Use a development or staging project, never production: it creates two
 * throwaway accounts (random emails at example.com, random passwords that are
 * never printed) and deletes them, and their organisation, at the end.
 *
 * Turn OFF "Confirm email" (Authentication → Sign In / Providers) on that
 * project. Otherwise every run sends real confirmation emails to example.com
 * addresses, which bounce, and Supabase can restrict a project's email for that.
 *
 * The AI assessment step also needs ANTHROPIC_API_KEY; without it that step is
 * skipped and says so in the report.
 */

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: the suite skips below.
}

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const enabled = process.env.E2E_JOURNEYS === "1" && Boolean(URL_ && SERVICE);

test.describe.configure({ mode: "serial", timeout: 120_000 });
test.skip(!enabled, "Set E2E_JOURNEYS=1 and the Supabase keys in .env.local to run the journeys.");

const run = randomBytes(4).toString("hex");
const talent = { name: `Journey Talent ${run}`, email: `talent-${run}@example.com`, password: randomBytes(18).toString("base64url"), username: `jt_${run}` };
const employer = { name: `Journey Employer ${run}`, email: `employer-${run}@example.com`, password: randomBytes(18).toString("base64url"), username: `je_${run}` };
const orgSlug = `journey-org-${run}`;
const opportunityTitle = `Journey test internship ${run}`;

let admin: SupabaseClient;
const createdUsers: string[] = [];

test.beforeAll(() => {
  admin = createClient(URL_!, SERVICE!, { auth: { persistSession: false, autoRefreshToken: false } });
});

test.afterAll(async () => {
  if (!enabled) return;
  await admin.from("organizations").delete().eq("slug", orgSlug);
  for (const id of createdUsers) await admin.auth.admin.deleteUser(id);
});

test.beforeEach(async ({ page }) => skipIntro(page));

async function logIn(page: Page, who: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(onboarding|dashboard|studio)/);
}

async function onboard(page: Page, who: { name: string; username: string }, accountType: string) {
  await page.goto("/onboarding");
  await page.getByRole("button", { name: accountType, exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Display name").fill(who.name);
  await page.getByLabel("Username").fill(who.username);
  await page.getByRole("button", { name: "Continue" }).click();
  // Journey 3: add skills (they start as self-reported).
  const skills = page.getByRole("list", { name: "Skills" }).getByRole("button");
  for (let i = 0; i < 3; i++) await skills.nth(i).click();
  await page.getByRole("button", { name: "Finish and open my dashboard" }).click();
  await page.waitForURL(/\/dashboard/);
}

test("1. register", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Your name").fill(talent.name);
  await page.getByLabel("Email", { exact: true }).fill(talent.email);
  await page.getByLabel("Password", { exact: true }).fill(talent.password);
  await page.locator('input[name="terms"]').check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/verify-email/);
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  // The confirmation email can't be opened here, so the test confirms the address with the admin API.
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((u) => u.email === talent.email);
  expect(user, "the sign-up created an auth user").toBeTruthy();
  createdUsers.push(user!.id);
  await admin.auth.admin.updateUserById(user!.id, { email_confirm: true });
});

test("2–3. create a profile and add skills", async ({ page }) => {
  await logIn(page, talent);
  await onboard(page, talent, "Student");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Discovery only shows public, open-to-work profiles; the test opts this account in.
  await admin.from("profiles").update({ visibility: "public", open_to_work: true }).eq("username", talent.username);
});

test("4. submit evidence", async ({ page }) => {
  await logIn(page, talent);
  await page.goto("/dashboard/projects/new");
  await page.getByLabel("Title").fill(`Accessible task board ${run}`);
  await page.getByLabel("One-line summary").fill("A keyboard-first task board built to practise accessible React.");
  await page.getByLabel("Description").fill("Built to learn roving tabindex, live regions and testing with Vitest. Decisions and trade-offs are written up in the README.");
  await page.getByLabel("Repository").fill("https://github.com/example/task-board");
  await page.getByRole("list", { name: "Skills" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.waitForURL(/\/dashboard\/projects\/[0-9a-f-]{36}/);

  await page.goto("/dashboard/skills");
  await page.locator('a[href^="/dashboard/skills/"]').first().click();
  await page.getByRole("tab", { name: "A link" }).click();
  await page.getByLabel("Title").fill("Write-up of the keyboard model");
  await page.getByLabel("Link").fill("https://example.com/write-up");
  await page.getByRole("button", { name: "Add evidence" }).click();
  await expect(page.getByRole("status").or(page.getByText(/added/i)).first()).toBeVisible();
});

test("5. receive an assessment", async ({ page }) => {
  test.skip(!process.env.ANTHROPIC_API_KEY, "ANTHROPIC_API_KEY isn't set, so no assessment can be produced.");
  await logIn(page, talent);
  await page.goto("/dashboard/skills");
  await page.locator('a[href^="/dashboard/skills/"]').first().click();
  await page.getByRole("button", { name: "Request AI assessment" }).click();
  await expect(page.getByText(/AI-assessed|rubric/i).first()).toBeVisible({ timeout: 90_000 });
});

test("6. build a roadmap", async ({ page }) => {
  await logIn(page, talent);
  await page.goto("/dashboard/roadmap");
  // Each role is a card: a visually hidden radio inside a clickable label.
  await page.locator('label:has(input[name="role_id"])').first().click();
  await page.getByRole("button", { name: "Create my roadmap" }).click();
  await expect(page.getByText("Working towards")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Skill by skill" })).toBeVisible();
});

test("9. create an employer account and organisation", async ({ page }) => {
  const { data, error } = await admin.auth.admin.createUser({ email: employer.email, password: employer.password, email_confirm: true, user_metadata: { display_name: employer.name } });
  expect(error).toBeNull();
  createdUsers.push(data.user!.id);
  await logIn(page, employer);
  await onboard(page, employer, "Employer / hiring manager");

  await page.goto("/studio/organization");
  await page.getByLabel("Organisation name").fill(`Journey Org ${run}`);
  await page.getByLabel("Public address").fill(orgSlug);
  await page.getByRole("button", { name: "Create organisation" }).click();
  // Creating the organisation opens its Studio overview.
  await expect(page.getByRole("heading", { level: 1, name: `Journey Org ${run}` })).toBeVisible();
});

test("10. publish an opportunity", async ({ page }) => {
  await logIn(page, employer);
  await page.goto("/studio/opportunities/new");
  await page.getByLabel("Title").fill(opportunityTitle);
  await page.getByLabel("Summary").fill("A paid, remote internship for someone who builds accessible interfaces.");
  await page.getByRole("list", { name: "Skills" }).first().getByRole("button").first().click();
  await page.getByRole("button", { name: "Save as draft" }).click();
  await page.waitForURL(/\/studio\/opportunities\/[0-9a-f-]{36}/);
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/Published\. It’s now listed/)).toBeVisible();
});

test("7–8. discover the opportunity and apply", async ({ page }) => {
  await logIn(page, talent);
  await page.goto("/opportunities");
  await page.getByRole("link", { name: opportunityTitle }).click();
  await expect(page.getByRole("heading", { level: 1, name: opportunityTitle })).toBeVisible();
  await page.getByLabel("Note to the team").fill("I built an accessible task board and would like to do this professionally.");
  await page.locator('input[name="consent"]').check();
  await page.getByRole("button", { name: "Send application" }).click();
  await expect(page.getByText(/application (was )?sent|applied/i).first()).toBeVisible();
});

test("11. discover talent", async ({ page }) => {
  await logIn(page, employer);
  await page.goto("/studio/talent");
  // Search is by skill. The talent picked the first skills in the catalog during onboarding.
  await page.getByRole("list", { name: "Skills" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.waitForURL(/[?&]skill=/);
  await expect(page.getByText(talent.name).first()).toBeVisible();
});
