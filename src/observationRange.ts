export interface ObservationRange {
  from: number;
  to: number;
}
export const HOUR = 3600000;
export const MAX_WIDTH = 90 * 24 * HOUR;
export function rangeParams(range: ObservationRange) {
  return { from: new Date(range.from).toISOString(), to: new Date(range.to).toISOString() };
}
// Date.parse normalizes some impossible ISO calendar dates (for example February 30).
export function parseObservationDate(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})(?:$|T)/.exec(value);
  if (!match) return NaN;
  const day = new Date(match[1] + "T00:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== match[1]) return NaN;
  return Date.parse(value);
}
export function parseRange(params: URLSearchParams) {
  if (!params.has("from") && !params.has("to")) return null;
  const from = parseObservationDate(params.get("from") ?? "");
  const to = parseObservationDate(params.get("to") ?? "");
  if (!(from < to && to <= Date.now() && to - from <= MAX_WIDTH))
    throw new Error("期間は過去の90日幅以内で指定してください");
  return { from, to };
}
