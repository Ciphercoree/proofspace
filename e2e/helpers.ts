import { expect, type Page } from "@playwright/test";

/** Skips the once-per-session opening animation, as a returning visitor would see it. */
export async function skipIntro(page: Page) {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("ps-intro", "1");
    } catch {}
  });
}

/** Collects console errors and uncaught exceptions for the rest of the test. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  return {
    errors,
    expectNone: () => expect(errors, errors.join("\n")).toEqual([]),
  };
}

export const PUBLIC_PAGES = [
  "/",
  "/how-it-works",
  "/pricing",
  "/about",
  "/contact",
  "/join",
  "/opportunities",
  "/talent",
  "/projects",
  "/legal/privacy",
  "/legal/terms",
  "/legal/cookies",
  "/legal/community",
  "/login",
  "/signup",
  "/forgot-password",
];
