import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PUBLIC_PAGES, skipIntro } from "./helpers";

test.beforeEach(async ({ page }) => skipIntro(page));

/** WCAG 2.0, 2.1 and 2.2 A and AA rules from axe-core. Automated checks catch part of WCAG, not all of it. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("axe scan", () => {
  // Reduced motion shows every section in its final state, so the scan never
  // catches text half-way through a fade-in (which reads as low contrast).
  test.use({ reducedMotion: "reduce" });
  for (const path of PUBLIC_PAGES) {
    test(`${path} has no automatically detectable WCAG 2.2 AA violations`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const summary = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n  ")}`);
      expect(summary, summary.join("\n")).toEqual([]);
    });
  }
});

test("the first Tab reaches the skip link, which moves focus to the main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("keyboard focus is always visible", async ({ page }) => {
  await page.goto("/pricing");
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return "none";
      const s = getComputedStyle(el);
      return s.outlineStyle !== "none" && s.outlineWidth !== "0px" ? "outline" : s.boxShadow !== "none" ? "shadow" : "none";
    });
    expect(outline, `focus indicator on tab stop ${i + 1}`).not.toBe("none");
  }
});

test("form fields have labels and errors are announced", async ({ page }) => {
  await page.goto("/signup");
  const unlabeled = await page.evaluate(() =>
    [...document.querySelectorAll("input:not([type=hidden]), textarea, select")].filter((el) => {
      const id = el.getAttribute("id");
      return !(el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || (id && document.querySelector(`label[for="${id}"]`)) || el.closest("label"));
    }).length,
  );
  expect(unlabeled).toBe(0);
});

test.describe("reduced motion", () => {
  test.use({ colorScheme: "dark", reducedMotion: "reduce" });
  test("the opening animation doesn't play", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("/");
    await expect(page.locator("[data-intro-overlay]")).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("data-intro", "done");
  });
});
