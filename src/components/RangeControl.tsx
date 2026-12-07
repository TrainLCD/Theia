import { useState } from "react";
import { HOUR, MAX_WIDTH, type ObservationRange } from "../observationRange";

function localInput(time: number) {
  const date = new Date(time);
  return new Date(time - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const stamp = (time: number) => new Date(time).toLocaleString("ja-JP", { hour12: false });
export function RangeControl({
  range,
  onChange,
  now,
}: {
  range: ObservationRange | null;
  onChange: (range: ObservationRange | null) => void;
  now: number;
}) {
  const [mode, setMode] = useState("recent");
  const [hours, setHours] = useState("1");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [anchor, setAnchor] = useState(0);
  const width = range ? range.to - range.from : 12 * HOUR;
  const end = preview ?? range?.to ?? now;
  const max = Math.max(anchor, range?.to ?? now);
  const min = Math.min(max - Math.max(48 * HOUR, width * 2), (range?.to ?? max) - width);
  const zone = now ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
  function apply(start: number, finish: number) {
    if (!(start < finish && finish <= Date.now() && finish - start <= MAX_WIDTH)) {
      setError("開始は終了より前、終了は現在まで、期間幅は90日以内で指定してください。");
      return;
    }
    setError("");
    setPreview(null);
    setFrom(localInput(start));
    setTo(localInput(finish));
    setAnchor(Date.now());
    onChange({ from: start, to: finish });
  }
  function recent(n: number) {
    const finish = Date.now();
    apply(finish - n * HOUR, finish);
  }
  function commit(endTime: number) {
    if (preview !== null) apply(endTime - width, endTime);
  }
  return (
    <details className="observation-range" open>
      <summary>
        観測期間 <b>{range ? "履歴" : "ライブ"}</b>{" "}
        <span>
          {end
            ? (range || preview !== null
                ? stamp(end - width) + " — "
                : "初期履歴12時間 ＋ ライブ · ") +
              stamp(end) +
              " · " +
              zone
            : "—"}
        </span>
      </summary>
      <div className="range-panel">
        <div className="range-actions">
          <button aria-pressed={mode === "recent"} onClick={() => setMode("recent")}>
            直近
          </button>
          <button
            aria-pressed={mode === "dates"}
            onClick={() => {
              setError("");
              setMode("dates");
              setFrom(localInput(end - width));
              setTo(localInput(end));
            }}
          >
            期間指定
          </button>
        </div>
        {mode === "recent" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              recent(Number(hours));
            }}
          >
            {[1, 6, 24].map((n) => (
              <button key={n} type="button" onClick={() => recent(n)}>
                {n}時間
              </button>
            ))}
            <label>
              直近{" "}
              <input
                type="number"
                min="0.001"
                max="2160"
                step="any"
                required
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />{" "}
              時間
            </label>
            <button>適用</button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              apply(Date.parse(from), Date.parse(to));
            }}
          >
            <label>
              開始日時
              <input
                required
                type="datetime-local"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              終了日時（含まず）
              <input
                required
                type="datetime-local"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
            <button>適用</button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        <label>
          表示する時間帯
          <input
            aria-label="表示する時間帯"
            type="range"
            min={min}
            max={max}
            step="any"
            value={end}
            aria-valuetext={end ? stamp(end - width) + " — " + stamp(end) : ""}
            onChange={(e) => setPreview(Number(e.target.value))}
            onPointerUp={(e) => commit(Number(e.currentTarget.value))}
            onBlur={(e) => commit(Number(e.currentTarget.value))}
            onPointerCancel={() => setPreview(null)}
            onKeyDown={(e) => {
              const delta: Record<string, number> = {
                ArrowLeft: -1,
                ArrowDown: -1,
                ArrowRight: 1,
                ArrowUp: 1,
              };
              if (e.key in delta || e.key === "Home" || e.key === "End") {
                e.preventDefault();
                const t =
                  e.key === "Home"
                    ? min
                    : e.key === "End"
                      ? max
                      : Math.max(min, Math.min(max, end + delta[e.key] * Math.min(width, HOUR)));
                setPreview(t);
              }
            }}
            onKeyUp={(e) => commit(Number(e.currentTarget.value))}
          />
        </label>
        <div className="range-scale">
          <span>{now ? stamp(min) : ""}</span>
          <span>{now ? stamp(max) : ""}</span>
        </div>
        {range && (
          <button
            onClick={() => {
              setPreview(null);
              setError("");
              onChange(null);
            }}
          >
            最新に戻る
          </button>
        )}
      </div>
    </details>
  );
}
