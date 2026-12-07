// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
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
  await act(async () => pending[1](Response.json({ messages: [] })));
  await act(async () => pending[0](Response.json({ error: "obsolete", messages: [] })));
  expect(result.current.now).toBe(second.to);
  expect(result.current.connection).toBe("closed");
  expect(result.current.lastError).toBeNull();
});
