// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { StopComparisonSummary } from "../stopComparison";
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
