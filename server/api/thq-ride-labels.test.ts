import { mockEvent } from "nitro/h3";
import { afterEach, expect, it, vi } from "vite-plus/test";
import handler from "./thq-ride-labels";
vi.mock("../utils/thqAuth", () => ({
  THQ_GRAPHQL_URL: "https://example.test/graphql",
  THQ_OBSERVER_TOKEN: "fixture-observer",
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("writes only a single visit with its observed revision and both server credentials", async () => {
  vi.stubEnv("THQ_EVENTS_AUTH_TOKEN", "fixture-writer");
  const fetcher = vi.fn().mockResolvedValue(Response.json({ data: { editRideLabel: true } }));
  vi.stubGlobal("fetch", fetcher);
  const send = (origin: string, target: string) =>
    handler(
      mockEvent("http://localhost/api/thq-ride-labels?sessionId=ride", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ target, disabled: false, revision: 1 }),
      }),
    );
  expect(((await send("https://foreign.test", "visit/2")) as Response).status).toBe(403);
  expect(((await send("http://localhost", "label/2")) as Response).status).toBe(400);
  expect(fetcher).not.toHaveBeenCalled();
  expect(await send("http://localhost", "visit/2")).toEqual({ editRideLabel: true });
  const init = fetcher.mock.calls[0][1];
  expect(init.headers).toMatchObject({
    Authorization: "Bearer fixture-observer",
    "X-THQ-Events-Token": "fixture-writer",
  });
  expect(JSON.parse(init.body).variables).toEqual({
    session: "ride",
    target: "visit/2",
    disabled: false,
    revision: 1,
  });
});

it("allows read-only history without exposing a write credential", async () => {
  vi.stubEnv("THQ_EVENTS_AUTH_TOKEN", "");
  const fetcher = vi.fn().mockResolvedValue(Response.json({ data: { rideLabels: [] } }));
  vi.stubGlobal("fetch", fetcher);
  const url = "http://localhost/api/thq-ride-labels?sessionId=ride";
  expect(await handler(mockEvent(url))).toEqual({ rideLabels: [], canEdit: false });
  expect(fetcher.mock.calls[0][1].headers).not.toHaveProperty("X-THQ-Events-Token");
  expect(((await handler(mockEvent(url, { method: "POST" }))) as Response).status).toBe(503);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
