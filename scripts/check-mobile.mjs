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
              session_id: "example",
              line_id: 1,
              state: "moving",
              coords: { latitude: 35.6, longitude: 139.7, speed: 30, accuracy: 8 },
              timestamp: Date.now(),
            },
          ],
        },
      }),
    );
    await page.route("**/api/thq-ride-history?*", (route) =>
      route.fulfill({
        json: {
          pressure: [
            {
              timestamp: 2000,
              properties: { sampleSensorMs: 1950, pressureHpa: 1001.25, rangeHpa: 0 },
            },
          ],
          settings: [
            { id: "example", timestamp: 1000, properties: { imuEnabled: false, sequence: 1 } },
          ],
          decisions: [
            {
              eventId: "a",
              stopId: "example",
              occurredAt: "2026-01-01T00:01:00Z",
              outcome: "DISTANCE_ARRIVAL_HELD",
              holdReason: "MOVING",
              fixSpeedMps: 0,
              evidence: {
                sensorMs: 1800,
                observation: { magneticSd: 0, vetoEvidence: true, guardedMagneticVeto: false },
                barometer: {
                  status: "STABLE",
                  pressureHpa: 1000,
                  sampleSensorMs: 1750,
                  rangeHpa: 0,
                },
              },
            },
            {
              eventId: "b",
              stopId: "example",
              occurredAt: "2026-01-01T00:00:00Z",
              outcome: "ARRIVAL_APPLIED",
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
      await page.getByRole("button", { name: "乗車詳細（磁場・気圧）" }).tap();
      const observations = page.getByRole("region", { name: "磁場・気圧の直近の観測" });
      await observations.getByText("1001.25 hPa", { exact: true }).waitFor();
      await observations.getByText("0 µT", { exact: true }).waitFor();
      await observations.getByText(/1950 ms/).waitFor();
      const box = await observations.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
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
      await page.getByRole("button", { name: /テスト端末/ }).click();
      await page.getByRole("button", { name: "乗車詳細（磁場・気圧）" }).click();
      const selected = page.locator(".network-sidebar > .wide-only");
      await selected.getByText("1001.25 hPa", { exact: true }).waitFor();
      await selected.locator("details").last().scrollIntoViewIfNeeded();
      assert.ok(
        await selected.evaluate((el) => el.scrollTop > 0),
        "Ride history must scroll inside the sidebar",
      );
    }
    await page.route("**/api/thq-stop-comparison?*", (route) =>
      route.fulfill({ json: { summary: { totalSegments: 0 } } }),
    );
    if (mobile) await picker.selectOption("magnetic");
    else await page.getByRole("button", { name: "磁気・停車判定" }).click();
    await page.getByLabel("乗車セッション ID").fill("example");
    await page.getByRole("button", { name: "集計する" }).click();
    const decision = page.locator("details").filter({ hasText: "距離による到着を保留" });
    await decision.locator("summary").click();
    await decision.getByText("0 µT", { exact: true }).waitFor();
    assert.equal(
      await decision.locator("dt").filter({ hasText: "実際の棄却" }).locator("+ dd").textContent(),
      "いいえ",
    );
    assert.equal(
      await decision
        .locator("dt")
        .filter({ hasText: "比較用の棄却根拠" })
        .locator("+ dd")
        .textContent(),
      "はい",
    );
    const bounds = await decision.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
    const legacy = page.locator("details").filter({ hasText: "分類による到着を採用" });
    await legacy.locator("summary").click();
    assert.equal(
      await legacy
        .locator("dt")
        .filter({ hasText: "磁場強度の標準偏差" })
        .locator("+ dd")
        .textContent(),
      "—",
    );
    await context.close();
  }
} finally {
  await browser.close();
}
