// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, afterEach, expect, it, vi } from "vite-plus/test";
import { HOUR, type ObservationRange } from "../observationRange";
import { RangeControl } from "./RangeControl";
beforeAll(() => {
  // jsdom does not implement the native dialog methods.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("advances the seek ceiling while idle, freezes it during a drag, and uses server time on End", async () => {
  vi.useFakeTimers();
  const initial = Date.parse("2024-02-29T10:00:00Z");
  vi.setSystemTime(initial + 60000);
  let serverTime = initial;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(serverTime)),
  );
  const change = vi.fn();
  function Harness() {
    const [range, setRange] = useState<ObservationRange | null>(null);
    return (
      <RangeControl
        range={range}
        now={range?.to ?? Date.now()}
        onChange={(r) => {
          change(r);
          setRange(r);
        }}
      />
    );
  }
  const ui = render(<Harness />);
  await act(async () => {
    fireEvent.click(ui.getByRole("button", { name: "観測期間" }));
    fireEvent.click(ui.getByRole("button", { name: "1時間" }));
    fireEvent.click(ui.getByRole("button", { name: "適用" }));
  });
  expect(change).toHaveBeenLastCalledWith({ from: initial - HOUR, to: initial });
  const slider = ui.getByRole("slider") as HTMLInputElement;
  await act(() => vi.advanceTimersByTime(1800000));
  expect(Number(slider.max)).toBe(initial + 1800000);
  fireEvent.pointerDown(slider);
  const frozen = [slider.min, slider.max];
  await act(() => vi.advanceTimersByTime(60000));
  expect([slider.min, slider.max]).toEqual(frozen);
  fireEvent.pointerCancel(slider);
  expect(Number(slider.max)).toBe(initial + 1860000);
  serverTime = initial + 1860555;
  fireEvent.keyDown(slider, { key: "End" });
  await act(async () => {
    fireEvent.keyUp(slider, { key: "End" });
  });
  expect(change).toHaveBeenLastCalledWith({ from: serverTime - HOUR, to: serverTime });
  fireEvent.click(ui.getByRole("button", { name: "観測期間" }));
  fireEvent.click(ui.getByRole("button", { name: "期間指定" }));
  const future = new Date(serverTime + 60000);
  const localTime = new Date(future.getTime() - future.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  fireEvent.change(ui.getByLabelText("終了日時（含まず）"), {
    target: { value: localTime },
  });
  await act(async () => {
    fireEvent.click(ui.getByRole("button", { name: "適用" }));
  });
  expect(change).toHaveBeenCalledTimes(2);
  expect(ui.getByRole("alert").textContent).toContain("終了は現在まで");
});

it("accumulates distinct key presses while server time is pending and discards obsolete responses", async () => {
  const to = Date.parse("2024-02-29T10:00:00Z");
  const deferred: Array<(res: Response) => void> = [];
  const fetcher = vi.fn(() => new Promise<Response>((resolve) => deferred.push(resolve)));
  vi.stubGlobal("fetch", fetcher);
  const change = vi.fn();
  const ui = render(<RangeControl now={to} range={{ from: to - HOUR, to }} onChange={change} />);
  const slider = ui.getByRole("slider") as HTMLInputElement;
  for (const count of [1, 2]) {
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    fireEvent.keyUp(slider, { key: "ArrowLeft" });
    expect(Number(slider.value)).toBe(to - count * HOUR);
  }
  fireEvent.blur(slider);
  expect(fetcher).toHaveBeenCalledTimes(2);
  await act(async () => deferred[1](Response.json(to)));
  await act(async () => deferred[0](Response.json(to)));
  expect(change).toHaveBeenCalledExactlyOnceWith({ from: to - 3 * HOUR, to: to - 2 * HOUR });
});
