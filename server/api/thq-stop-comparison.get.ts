import { defineHandler } from "nitro";
import { stopComparisonFields, type StopComparisonResult } from "../../src/stopComparison";
import { THQ_GRAPHQL_URL, THQ_OBSERVER_TOKEN } from "../utils/thqAuth";

const query = `query StopComparison($sessionIds: [String!]) {
  stopComparisonSummary(sessionIds: $sessionIds) { ${stopComparisonFields.join(" ")} }
}`;

export default defineHandler(async (event): Promise<StopComparisonResult> => {
  if (!THQ_OBSERVER_TOKEN) return { error: "THQ の観測用トークンが未設定です。" };
  const sessionIds = event.url.searchParams.getAll("sessionId");
  try {
    const response = await fetch(THQ_GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${THQ_OBSERVER_TOKEN}`,
      },
      body: JSON.stringify({ query, variables: sessionIds.length ? { sessionIds } : {} }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return { error: `THQ が HTTP ${response.status} を返しました。` };
    const body = await response.json();
    if (body.errors?.length)
      return { error: body.errors.map((e: { message: string }) => e.message).join(" / ") };
    const summary = body.data?.stopComparisonSummary;
    if (
      !summary ||
      !stopComparisonFields.every(
        (field) => Number.isSafeInteger(summary[field]) && summary[field] >= 0,
      )
    ) {
      return { error: "THQ の応答に必要な集計値がありません。" };
    }
    return { summary };
  } catch {
    return { error: "THQ から停車判定の集計を取得できませんでした。" };
  }
});
