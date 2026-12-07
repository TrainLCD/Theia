import { mockEvent } from "nitro/h3";
import { afterEach, expect, it, vi } from "vite-plus/test";
import handler from "./thq-ride-history.get";

vi.mock("../utils/thqAuth", () => ({
  THQ_GRAPHQL_URL: "https://thq.example/graphql",
  THQ_OBSERVER_TOKEN: "fixture",
}));
afterEach(() => vi.unstubAllGlobals());

it.each(["barometer", "legacy", "current", "unauthorized"])(
  "照会先の契約に応じて乗車履歴を取得する %s",
  async (schema) => {
    // 旧スキーマではフォールバック後の判定クエリにも期間を引き継ぐ。
    const bounds =
      schema === "legacy"
        ? { from: "2024-03-01T00:00:00.000Z", to: "2024-03-01T01:00:00.000Z" }
        : undefined;
    const queries: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url, init) => {
        expect(init.headers.Authorization).toBe("Bearer fixture");
        const { query, variables } = JSON.parse(init.body);
        expect(variables).toEqual({ id: "synthetic", ...bounds });
        if (bounds) expect(query).toContain("from: $from, to: $to");
        if (query.includes('eventName: "barometer_observed"'))
          return Response.json({
            data: {
              rows: [
                { timestamp: 1, properties: { pressureHpa: 1012, rangeHpa: 0, sampleSensorMs: 0 } },
              ],
            },
          });
        if (query.includes("interactionEvents")) {
          expect(query).toContain('eventName: "imu_settings_observed"');
          return Response.json({
            data: { rows: [1, 2].map((sequence) => ({ timestamp: 1, properties: { sequence } })) },
          });
        }
        queries.push(query);
        if (schema === "unauthorized")
          return Response.json({ errors: [{ message: "unauthorized" }] });
        for (const field of ["barometer", "evidence"]) {
          if (query.includes(field) && (schema === "legacy" || schema === field))
            return Response.json({ errors: [{ message: `Unknown field "${field}" on type` }] });
        }
        return Response.json({ data: { rows: [{ outcome: "ARRIVAL_HELD", etaSeconds: 0 }] } });
      }),
    );
    const data = await handler(
      mockEvent(
        "/api/thq-ride-history?" + new URLSearchParams({ sessionId: "synthetic", ...bounds }),
      ),
    );
    expect(data.pressure?.[0]?.properties?.rangeHpa).toBe(0);
    expect(data.settings?.map((row) => row.properties?.sequence)).toEqual([2, 1]);
    expect(data.decisions).toEqual(
      schema === "unauthorized" ? null : [{ outcome: "ARRIVAL_HELD", etaSeconds: 0 }],
    );
    expect(queries.length).toBe(schema === "legacy" ? 3 : schema === "barometer" ? 2 : 1);
  },
);
