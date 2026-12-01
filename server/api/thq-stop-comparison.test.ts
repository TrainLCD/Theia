import { mockEvent } from "nitro/h3";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { stopComparisonFields } from "../../src/stopComparison";
import handler from "./thq-stop-comparison.get";

vi.mock("../utils/thqAuth", () => ({
  THQ_GRAPHQL_URL: "https://thq.example/graphql",
  THQ_OBSERVER_TOKEN: "observer-for-test",
}));

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["", {}],
  ["?sessionId=ride%2B1&sessionId=ride-2", { sessionIds: ["ride+1", "ride-2"] }],
])("全乗車または指定した乗車の集計を観測用トークンで取得する %s", async (search, variables) => {
  const summary = Object.fromEntries(stopComparisonFields.map((key) => [key, 0]));
  const fetch = vi
    .fn()
    .mockResolvedValue(Response.json({ data: { stopComparisonSummary: summary } }));
  vi.stubGlobal("fetch", fetch);
  await expect(handler(mockEvent(`/api/thq-stop-comparison${search}`))).resolves.toEqual({
    summary,
  });
  const [url, request] = fetch.mock.calls[0];
  expect(url).toBe("https://thq.example/graphql");
  expect(request.headers.Authorization).toBe("Bearer observer-for-test");
  expect(JSON.parse(request.body).variables).toEqual(variables);
  expect(JSON.parse(request.body).query).toContain(
    "stopComparisonSummary(sessionIds: $sessionIds)",
  );
});

it.each([
  { errors: [{ message: "unauthorized" }] },
  { data: { stopComparisonSummary: { totalSegments: 0 } } },
])("GraphQL エラーや不完全な応答を空の集計として返さない", async (body) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));
  await expect(handler(mockEvent("/api/thq-stop-comparison"))).resolves.toEqual({
    error: expect.any(String),
  });
});
