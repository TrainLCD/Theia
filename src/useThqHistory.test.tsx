// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { useThqDevices } from "./useThqSocket";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("ignores a superseded historical response even when the transport finishes after abort", async () => {
  const pending: Array<(value: Response) => void> = [];
  const fetcher = vi.fn(() => new Promise<Response>((resolve) => pending.push(resolve)));
  vi.stubGlobal("fetch", fetcher);
  const first = { from: 1000, to: 2000 },
    second = { from: 3000, to: 4000 };
  const { rerender, result } = renderHook((range) => useThqDevices("/events", "/snapshot", range), {
    initialProps: first,
  });
  rerender(second);
  await waitFor(() => expect(pending.length).toBe(2));
  await act(async () => pending[1](Response.json({ messages: [] })));
  await act(async () => pending[0](Response.json({ error: "obsolete", messages: [] })));
  expect(result.current.now).toBe(second.to);
  expect(result.current.connection).toBe("closed");
  expect(result.current.lastError).toBeNull();
});

it("projects cached events with half-open bounds and only fetches the final slider position", async () => {
  const events = [1000, 1500, 1900].map((timestamp) => ({
    id: String(timestamp),
    type: "location_update",
    timestamp,
    device: String(timestamp),
    line_id: 1,
    coords: { latitude: 35, longitude: 139 },
  }));
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ messages: events }))
    .mockResolvedValueOnce(Response.json({ messages: [events[1]] }));
  vi.stubGlobal("fetch", fetcher);
  const original = { from: 1000, to: 2000 };
  const { rerender, result } = renderHook((range) => useThqDevices("/events", "/snapshot", range), {
    initialProps: original,
  });
  await waitFor(() => expect(result.current.connection).toBe("closed"));
  rerender({ from: 1200, to: 1950 });
  rerender({ from: 1500, to: 1900 });
  expect([...result.current.devices.keys()]).toEqual(["1500"]);
  expect(result.current.connection).toBe("connecting");
  expect(fetcher).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(result.current.connection).toBe("closed"));
  rerender({ ...original });
  expect(result.current.devices.size).toBe(3);
  expect(result.current.connection).toBe("closed");
  expect(fetcher).toHaveBeenCalledTimes(2);
});
