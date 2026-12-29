// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { StopComparisonSummary } from "../stopComparison";
import { RideHistoryView } from "./RideHistoryView";
import { MagneticView } from "./MagneticView";

const summary: StopComparisonSummary = {
  rides: 2,
  totalSegments: 9,
  disagreementSegments: 4,
  magneticMissingSegments: 1,
  magneticFallbackSegments: 2,
  labeledSegments: 3,
  resolvedFalseStops: 2,
  introducedFalseStops: 0,
  targetArrivals: 5,
  detectedWithMagnetic: 4,
  detectedWithoutMagnetic: 3,
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("実到着を分母に比較し、セッション指定で該当しないときは空表示に切り替える", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ summary }))
    .mockResolvedValueOnce(Response.json({ summary: { ...summary, rides: 0, totalSegments: 0 } }));
  vi.stubGlobal("fetch", fetch);
  render(<MagneticView />);
  await screen.findByText("80.0%（4 / 5 駅）");
  expect(screen.getByText("60.0%（3 / 5 駅）")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("乗車セッション ID"), {
    target: { value: " a+1、b, a+1 " },
  });
  fireEvent.click(screen.getByRole("button", { name: "集計する" }));
  await screen.findByText("対象の乗車に停車判定の比較記録はありません。");
  expect(fetch.mock.calls[1][0]).toBe("/api/thq-stop-comparison?sessionId=a%2B1&sessionId=b");
  expect(screen.queryByText("80.0%（4 / 5 駅）")).toBeNull();
});

it("取得失敗から再集計でき、手動ラベルのない乗車で検出率を表示しない", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ error: "THQ unavailable" }))
      .mockResolvedValueOnce(
        Response.json({
          summary: {
            ...summary,
            targetArrivals: 0,
            labeledSegments: 0,
            detectedWithMagnetic: 0,
            detectedWithoutMagnetic: 0,
          },
        }),
      ),
  );
  render(<MagneticView />);
  expect((await screen.findByRole("alert")).textContent).toContain("THQ unavailable");
  fireEvent.click(screen.getByRole("button", { name: "集計する" }));
  await screen.findByText("実到着の記録がありません。");
  expect(screen.getByText("評価できる区間がありません。")).toBeTruthy();
  expect(screen.queryByText(/%/)).toBeNull();
});

it.each([
  {
    name: "気圧のみ",
    pressure: [
      { timestamp: 5, properties: { sampleSensorMs: 0, pressureHpa: 1000.5, rangeHpa: null } },
    ],
    evidence: null,
    expected: ["1000.5 hPa", "サンプルのセンサー時刻　0 ms", "15秒間の気圧差（最大−最小）　—"],
    missing: 1,
  },
  {
    name: "磁場のみ",
    pressure: [],
    evidence: { sensorMs: 0, observation: { magneticSd: 0 }, barometer: null },
    expected: ["0 µT", "判定のセンサー時刻　0 ms"],
    missing: 1,
  },
  {
    name: "旧スキーマ",
    pressure: [],
    evidence: undefined,
    expected: [
      "磁場の観測情報を取得できませんでした。",
      "気圧の履歴をすべて取得できませんでした。",
    ],
    missing: 0,
  },
  {
    name: "サンプル時刻のない気圧イベント",
    pressure: [
      {
        timestamp: Date.parse("2026-01-02"),
        properties: { pressureHpa: 1002, sampleSensorMs: null },
      },
    ],
    evidence: { barometer: { pressureHpa: 1000, sampleSensorMs: 1750 } },
    expected: ["1002 hPa", "サンプルのセンサー時刻　—"],
    missing: 1,
  },
  { name: "旧セッション", pressure: [], evidence: null, expected: [], missing: 2 },
])("$name の観測値と欠測を区別する", async ({ pressure, evidence, expected, missing }) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        settings: [],
        pressure,
        decisions: [{ eventId: "decision", occurredAt: "2026-01-01T00:00:00Z", evidence }],
      }),
    ),
  );
  render(<RideHistoryView sessionId="ride" />);
  const summary = within(await screen.findByRole("region", { name: "磁場・気圧の直近の観測" }));
  for (const label of expected) expect(summary.getByText(label.replaceAll("　", " "))).toBeTruthy();
  expect(summary.queryAllByText("観測記録はありません。")).toHaveLength(missing);
});

it("停車駅を特定できない保留を理由の欠損や未対応の理由と区別する", async () => {
  const decisions = ["AMBIGUOUS_STOP", null, "NEW_REASON"].map((holdReason, index) => ({
    eventId: String(index),
    occurredAt: "2026-01-01T00:00:00Z",
    outcome: "ARRIVAL_HELD",
    holdReason,
  }));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      Response.json(
        url.includes("thq-ride-labels")
          ? { rideLabels: [], canEdit: false }
          : { settings: [], pressure: [], decisions },
      ),
    ),
  );
  render(<RideHistoryView sessionId="ride" />);
  const reasons = await screen.findAllByText("保留理由");
  expect(reasons.map((label) => label.nextElementSibling?.textContent)).toEqual([
    "停車駅を特定できず",
    "—",
    "NEW_REASON",
  ]);
});

it("停車を除外すると同じ乗車の検出率を再集計する", async () => {
  let excluded = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (url.includes("thq-ride-labels")) {
        if (init.method === "POST") {
          excluded = true;
          return Response.json({ editRideLabel: true });
        }
        return Response.json({
          canEdit: true,
          rideLabels: [
            {
              labelId: "label/1",
              visitId: "visit/1",
              stationId: 1,
              timestamp: 1000,
              kind: "actual_arrival",
              cancelled: false,
              excluded,
              visitRevision: Number(excluded),
            },
          ],
        });
      }
      if (url.includes("thq-ride-history"))
        return Response.json({ settings: [], decisions: [], pressure: [] });
      return Response.json({ summary: excluded ? { ...summary, targetArrivals: 4 } : summary });
    }),
  );
  render(<MagneticView />);
  fireEvent.change(screen.getByLabelText("乗車セッション ID"), { target: { value: "ride" } });
  fireEvent.click(screen.getByRole("button", { name: "集計する" }));
  await screen.findByText("80.0%（4 / 5 駅）");
  fireEvent.click(await screen.findByRole("button", { name: "この停車を採点から除外" }));
  await screen.findByText("100.0%（4 / 4 駅）");
  await screen.findByRole("button", { name: "この停車を採点に戻す" });
});
