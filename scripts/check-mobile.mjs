import assert from "node:assert/strict";
import { chromium } from "playwright-core";

// Exercise the built Docker image with the same login credentials as the CI smoke test.
const origin = process.argv[2] ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [320, 390, 1280]) {
    const mobile = width < 900;
    const context = await browser.newContext({
      viewport: { width, height: 740 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const page = await context.newPage();
    await page.route("**/api/thq-snapshot", (route) =>
      route.fulfill({
        json: {
          messages: [
            {
              id: "responsive-test",
              type: "location_update",
              device: "テスト端末",
              line_id: 1,
              state: "moving",
              coords: { latitude: 35.6, longitude: 139.7, speed: 30, accuracy: 8 },
              timestamp: Date.now(),
            },
          ],
        },
      }),
    );
    await page.goto(origin);
    await page.getByLabel("ユーザー名").fill("test");
    await page.getByLabel("パスワード").fill("ci-only");
    await page.getByRole("button", { name: "ログイン", exact: true }).click();
    // SSR renders both navigation controls. Wait for the dashboard stylesheet
    // to apply its breakpoint before inspecting which control is visible.
    await page.waitForURL(new URL("/", origin).href, { waitUntil: "load" });
    const picker = page.getByRole("combobox", { name: "表示画面" });
    const tab = page.getByRole("button", { name: "端末一覧", exact: true });
    if (mobile) {
      const row = page.getByRole("button", { name: /テスト端末/ });
      await row.waitFor();
      assert.equal(await picker.isVisible(), true);
      assert.equal(await tab.isVisible(), false);
      const bounds = await row.boundingBox();
      assert.ok(
        bounds.width >= width * 0.7 && bounds.height >= 44,
        "Device must be readable and tappable",
      );
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, "Device must fit the viewport");
      await row.tap();
      assert.equal(await row.getAttribute("aria-expanded"), "true");
      await page.locator(".mobile-devices .device-detail").waitFor();
      await row.tap();
      assert.equal(await row.getAttribute("aria-expanded"), "false");
      await picker.selectOption("engineer");
      await page.locator(".diagnostic-row").first().tap();
      await page.getByRole("button", { name: "端末一覧へ戻る" }).tap();
      await picker.selectOption("map");
      await page.getByTitle("拡大").tap();
    } else {
      await tab.waitFor();
      assert.equal(await picker.isVisible(), false);
      const list = await page.locator(".device-list").boundingBox();
      const panel = await page.locator(".network-sidebar").boundingBox();
      assert.ok(list.x + list.width <= panel.x + 1, "Desktop panels must sit side by side");
    }
    await context.close();
  }
} finally {
  await browser.close();
}
