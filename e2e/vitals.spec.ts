import { expect, test } from "@playwright/test";
import { skipIntro } from "./helpers";

/**
 * Lab measurements of two Core Web Vitals on the production build, on this
 * machine. They are a regression guard, not field data: real users on slower
 * devices and networks will see different numbers.
 */
test.beforeEach(async ({ page }) => skipIntro(page));

for (const path of ["/", "/how-it-works", "/pricing", "/opportunities", "/login"]) {
  test(`${path} paints its main content quickly and doesn't shift`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    // LCP is read before scrolling: real scrolling ends LCP measurement, but a scripted one doesn't.
    const lcp = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let t = 0;
          new PerformanceObserver((l) => l.getEntries().forEach((e) => (t = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
          setTimeout(() => resolve(t), 300);
        }),
    );
    // Then scroll through the page so layout shifts from lazy sections are counted too.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
    });
    const cls = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let sum = 0;
          new PerformanceObserver((l) =>
            l.getEntries().forEach((e) => {
              const shift = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
              if (!shift.hadRecentInput) sum += shift.value;
            }),
          ).observe({ type: "layout-shift", buffered: true });
          setTimeout(() => resolve(sum), 300);
        }),
    );
    test.info().annotations.push({ type: "vitals", description: `LCP ${Math.round(lcp)} ms, CLS ${cls.toFixed(3)}` });
    expect(lcp, "Largest Contentful Paint (ms)").toBeLessThan(2500);
    expect(cls, "Cumulative Layout Shift").toBeLessThan(0.1);
  });
}
