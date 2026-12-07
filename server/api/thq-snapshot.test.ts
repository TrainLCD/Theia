import { mockEvent } from "nitro/h3";
import { afterEach, expect, it, vi } from "vite-plus/test";
import handler from "./thq-snapshot";

vi.mock("../utils/thqAuth", () => ({
  THQ_GRAPHQL_URL: "https://thq.example/graphql",
  THQ_OBSERVER_TOKEN: "fixture",
}));
afterEach(() => vi.unstubAllGlobals());

it("applies both bounds and existing caps to every upstream event stream", async () => {
  const from = "2024-02-29T23:00:00.000Z",
    to = "2024-03-01T01:00:00.000Z";
  const upstream = vi.fn(async (_url, init) => {
    const { query, variables } = JSON.parse(init.body);
    expect(variables).toEqual({ from, to, locLimit: 1000, logLimit: 40, interLimit: 500 });
    expect(query.match(/from: \$from, to: \$to/g)).toHaveLength(4);
    return Response.json({ data: { locations: [], warns: [], errs: [], interactions: [] } });
  });
  vi.stubGlobal("fetch", upstream);
  expect(
    await handler(mockEvent("/api/thq-snapshot?" + new URLSearchParams({ from, to }))),
  ).toEqual({ messages: [] });
  expect(upstream).toHaveBeenCalledOnce();
});
it.each([
  "from=2024-01-01",
  "from=2024-01-01&to=2024-01-01",
  "from=2024-01-01&to=2025-01-01",
  "from=invalid&to=2024-01-01",
  "from=2024-02-30T00:00:00.000Z&to=2024-03-02T00:00:00.000Z",
  "from=2024-02-29&to=2024-02-30",
  "from=2023-02-29&to=2023-03-02",
  "from=2024-04-29&to=2024-04-31",
  "from=2999-01-01&to=2999-01-02",
])("rejects invalid bounds before querying THQ: %s", async (search) => {
  const upstream = vi.fn();
  vi.stubGlobal("fetch", upstream);
  expect(await handler(mockEvent("/api/thq-snapshot?" + search))).toMatchObject({
    messages: [],
    error: expect.any(String),
  });
  expect(upstream).not.toHaveBeenCalled();
});
