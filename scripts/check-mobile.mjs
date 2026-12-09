import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

// Exercise the built Docker image with the same login credentials as the CI smoke test.
const origin = process.argv[2] ?? "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const colorScheme of ["light", "dark"]) {
    for (const width of [320, 390, 1280]) {
      const mobile = width < 900;
      const context = await browser.newContext({
        colorScheme,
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
                type: "_line_meta",
                id: 1,
                name: "中央線",
                nameRoman: null,
                color: "#c25a16",
                stations: [
                  { id: 1, name: "東京", latitude: 35.6, longitude: 139.7 },
                  { id: 2, name: "神田", latitude: 35.62, longitude: 139.72 },
                ],
              },
              {
                id: "interaction",
                type: "interaction",
                device: "テスト端末",
                session_id: "example",
                event_name: "画面表示",
                timestamp: Date.now(),
              },

              {
                id: "responsive-test",
                battery_level: 0.18,
                battery_state: 2,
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
      async function capture(name) {
        const directory = process.env.THEIA_SCREENSHOTS;
        if (!directory) return;
        await mkdir(directory, { recursive: true });
        await page.screenshot({ path: join(directory, `${name}-${width}-${colorScheme}.png`) });
      }
      await page.goto(origin);
      await page.locator("aside img").evaluate((img) => img.decode());
      await capture("login");
      await page.getByLabel("ユーザー名").fill("test");
      await page.getByLabel("パスワード").fill("ci-only");
      await page.getByRole("button", { name: "ログイン", exact: true }).click();
      // SSR renders both navigation controls. Wait for the dashboard stylesheet
      // to apply its breakpoint before inspecting which control is visible.
      await page.waitForURL(new URL("/", origin).href, { waitUntil: "load" });
      const picker = page.locator(".menu-trigger");
      async function switchView(label) {
        await picker.click();
        const menu = page.getByRole("dialog");
        for (const option of await menu.locator("section button").all()) {
          const icon = await option.locator("svg").boundingBox();
          const label = await option.locator("span").boundingBox();
          assert.ok(icon && label && icon.width === 18 && label.x - icon.x - icon.width >= 7.9);
        }
        await capture("menu");
        await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
      }
      const tab = page.getByRole("button", { name: "端末一覧", exact: true });
      async function navigate(label) {
        if (mobile) await switchView(label);
        else
          await page
            .locator(".desktop-navigation")
            .getByRole("button", { name: label, exact: true })
            .click();
      }
      await page
        .locator(".device-list")
        .getByRole("button", { name: /テスト端末/ })
        .first()
        .waitFor();
      await capture("devices");
      if (!mobile) {
        await page.locator(".desktop-menu-trigger").click();
        await capture("menu");
        await page.keyboard.press("Escape");
      }
      await page.getByRole("button", { name: "端末詳細 ›" }).click();
      const deviceDialog = page.getByRole("dialog", { name: "端末詳細" });
      await capture("device-detail");
      await deviceDialog.getByRole("button", { name: "乗車詳細（磁場・気圧）" }).click();
      await deviceDialog.getByRole("region", { name: "磁場・気圧の直近の観測" }).waitFor();
      await capture("ride-detail");
      await deviceDialog.getByRole("button", { name: "端末一覧へ戻る" }).click();
      for (const [name, label] of [
        ["map", "路線マップ"],
        ["line", "路線別詳細"],
        ["diagnostics", "端末診断"],
        ["events", "操作ログ"],
        ["battery", "バッテリー残量"],
      ]) {
        await navigate(label);
        if (name === "battery") await page.getByRole("button", { name: "残量が少ない" }).click();
        if (name === "events")
          await page.getByRole("combobox", { name: "イベント" }).selectOption("画面表示");
        await capture(name);
      }
      await navigate("端末一覧");
      if (
        mobile &&
        (await page.locator(".device-toggle").first().getAttribute("aria-expanded")) === "true"
      )
        await page.locator(".device-toggle").first().click();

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
        assert.ok(
          bounds.x >= 0 && bounds.x + bounds.width <= width,
          "Device must fit the viewport",
        );
        await row.scrollIntoViewIfNeeded();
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
        await switchView("端末診断");
        await page.locator(".diagnostic-row").first().tap();
        await page.getByRole("button", { name: "端末一覧へ戻る" }).tap();
        await switchView("路線マップ");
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
        await selected.getByRole("button", { name: "判定履歴を開く" }).scrollIntoViewIfNeeded();
        assert.ok(
          await selected.evaluate((el) => el.scrollTop > 0),
          "Ride history must scroll inside the sidebar",
        );
      }
      if (mobile) await switchView("端末一覧");
      const ranges = [];
      await page.route("**/api/thq-snapshot?*", (route) => {
        const params = new URL(route.request().url()).searchParams;
        const from = Date.parse(params.get("from"));
        const to = Date.parse(params.get("to"));
        ranges.push({ from, to });
        return route.fulfill({
          json: {
            messages:
              ranges.length === 1
                ? [
                    {
                      type: "location_update",
                      device: "履歴専用端末",
                      session_id: "history-session",
                      line_id: 1,
                      state: "moving",
                      coords: { latitude: 35.6, longitude: 139.7, speed: 10, accuracy: 5 },
                      timestamp: from,
                    },
                  ]
                : [],
          },
        });
      });
      // The device runs a minute ahead of the THQ proxy.
      await page.evaluate(() => {
        const realNow = Date.now.bind(Date);
        Date.now = () => realNow() + 60000;
      });
      const serverClock = page.waitForResponse(
        (r) => new URL(r.url()).pathname === "/api/observation-time",
      );
      await page.getByRole("button", { name: "観測期間", exact: true }).click();
      await capture("range-recent");
      await page.getByRole("button", { name: "6時間", exact: true }).click();
      await page.getByRole("button", { name: "適用", exact: true }).click();
      await page.getByText("履歴専用端末", { exact: true }).first().waitFor({ state: "attached" });
      assert.equal(await page.getByText("テスト端末", { exact: true }).count(), 0);
      assert.equal(await page.getByText("LIVE", { exact: true }).count(), 0);
      assert.equal(ranges[0].to, await (await serverClock).json());
      assert.equal(ranges[0].to - ranges[0].from, 6 * 3600000);
      await page.route("**/api/thq-ride-history?*history-session*", (route) => {
        const params = new URL(route.request().url()).searchParams;
        assert.equal(Date.parse(params.get("from")), ranges[0].from);
        assert.equal(Date.parse(params.get("to")), ranges[0].to);
        return route.fulfill({
          json: {
            pressure: [{ timestamp: ranges[0].from, properties: { pressureHpa: 990 } }],
            decisions: [],
            settings: [],
          },
        });
      });
      await page
        .locator(".device-list")
        .getByRole("button", { name: /履歴専用端末/ })
        .last()
        .click();
      await page.getByRole("button", { name: "乗車詳細（磁場・気圧）" }).click();
      await page.getByText("990 hPa", { exact: true }).first().waitFor();
      assert.equal(await page.getByText("1001.25 hPa", { exact: true }).count(), 0);
      const freezeRequest = page.waitForRequest(
        (r) => new URL(r.url()).pathname === "/api/thq-freezes",
      );
      await page.route("**/api/thq-freezes?*", (route) =>
        route.fulfill({ json: { freezes: [], sessions: [], summary: [], lines: [] } }),
      );
      if (mobile) await switchView("位置ログ欠落");
      else await page.getByRole("button", { name: "位置ログ欠落", exact: true }).click();
      await capture("freeze");
      const filter = page.getByRole("button", { name: "欠落の集計条件" });
      await filter.click();
      await capture("freeze-filter");
      await page.keyboard.press("Escape");
      assert.ok(await filter.evaluate((el) => el === document.activeElement));
      const freezeParams = new URL((await freezeRequest).url()).searchParams;
      assert.equal(Date.parse(freezeParams.get("from")), ranges[0].from);
      assert.equal(Date.parse(freezeParams.get("to")), ranges[0].to);
      if (mobile) await switchView("端末一覧");
      else await tab.click();
      const seek = page.getByRole("slider", { name: "表示する時間帯" });
      const box = await seek.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
      if (mobile) await seek.tap({ position: { x: 10, y: 12 } });
      else {
        await seek.focus();
        await page.keyboard.down("ArrowLeft");
        await page.keyboard.down("ArrowLeft");
        assert.equal(ranges.length, 1);
        await page.keyboard.up("ArrowLeft");
      }
      await page.getByText("対象期間に観測記録はありません").waitFor();
      assert.equal(ranges.length, 2);
      assert.ok(ranges[1].to < ranges[0].to);
      assert.ok(ranges.every((r) => r.to - r.from === 6 * 3600000));
      await page.getByRole("button", { name: "観測期間", exact: true }).click();
      await page.getByRole("button", { name: "期間指定" }).click();
      await capture("range-dates");
      await page.getByLabel("開始日時").fill("2024-02-29T23:00");
      await page.getByLabel("終了日時（含まず）").fill("2024-02-29T22:00");
      await page.getByRole("button", { name: "適用", exact: true }).click();
      await page.getByRole("alert").filter({ hasText: "開始は終了より前" }).waitFor();
      assert.equal(ranges.length, 2);
      await page.getByLabel("終了日時（含まず）").fill("2024-03-01T01:00");
      const loaded = page.waitForResponse((r) => r.url().includes("/api/thq-snapshot?"));
      await page.getByRole("button", { name: "適用", exact: true }).click();
      await loaded;
      assert.equal(ranges[2].to - ranges[2].from, 7200000);
      await page.getByRole("button", { name: "最新に戻る" }).click();
      await page.getByText("テスト端末", { exact: true }).first().waitFor({ state: "attached" });
      await page.route("**/api/thq-stop-comparison?*", (route) =>
        route.fulfill({
          json: {
            summary: {
              rides: 2,
              totalSegments: 8,
              disagreementSegments: 2,
              magneticMissingSegments: 0,
              magneticFallbackSegments: 1,
              labeledSegments: 4,
              resolvedFalseStops: 1,
              introducedFalseStops: 0,
              targetArrivals: 5,
              detectedWithMagnetic: 5,
              detectedWithoutMagnetic: 4,
            },
          },
        }),
      );
      if (mobile) await switchView("磁気・停車判定");
      else await page.getByRole("button", { name: "磁気・停車判定" }).click();
      await page.getByRole("heading", { name: "到着検出率" }).waitFor();
      await capture("magnetic");
      await page.getByLabel("乗車セッション ID").fill("example");
      await page.getByRole("button", { name: "集計する" }).click();
      await page.getByRole("button", { name: "判定履歴を開く" }).click();
      const decision = page.locator("details").filter({ hasText: "距離による到着を保留" });
      await decision.locator("summary").click();
      await decision.getByText("0 µT", { exact: true }).waitFor();
      assert.equal(
        await decision
          .locator("dt")
          .filter({ hasText: "実際の棄却" })
          .locator("+ dd")
          .textContent(),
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
      await capture("judgement");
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
  }
} finally {
  await browser.close();
}
