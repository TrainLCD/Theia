export interface ObservationRange {
  from: number;
  to: number;
}
export const HOUR = 3600000;
export const MAX_WIDTH = 90 * 24 * HOUR;
export function rangeParams(range: ObservationRange) {
  return { from: new Date(range.from).toISOString(), to: new Date(range.to).toISOString() };
}
export function parseRange(params: URLSearchParams) {
  if (!params.has("from") && !params.has("to")) return null;
  const from = Date.parse(params.get("from") ?? "");
  const to = Date.parse(params.get("to") ?? "");
  if (!(from < to && to <= Date.now() && to - from <= MAX_WIDTH))
    throw new Error("期間は過去の90日幅以内で指定してください");
  return { from, to };
}
