import { Clock, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { HOUR, MAX_WIDTH, parseObservationDate, type ObservationRange } from "../observationRange";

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
  const filters = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState("recent");
  const [draftEnd, setDraftEnd] = useState<number | null>(null);
  const [hours, setHours] = useState("1");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const [pendingEnd, setPendingEnd] = useState<number | null>(null);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const [clock, setClock] = useState<{ time: number; received: number } | null>(null);
  const [wallTime, setWallTime] = useState(0);
  const [dragBounds, setDragBounds] = useState<{ min: number; max: number } | null>(null);
  const live = range === null;
  // Anchor live seeks to the server even if the workstation clock is skewed.
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    void fetch("/api/observation-time", {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const time: number = await response.json();
        if (!Number.isSafeInteger(time)) throw new Error();
        if (!controller.signal.aborted) {
          setClock({ time, received: performance.now() });
          setWallTime(time);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("時刻を取得できませんでした。直近の期間を選択して再試行してください。");
      });
    return () => controller.abort();
  }, [live]);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (!clock) return;
    const tick = () => setWallTime(clock.time + Math.floor(performance.now() - clock.received));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [clock]);
  const width = range ? range.to - range.from : 12 * HOUR;
  const max = dragBounds?.max ?? (clock ? Math.max(wallTime, range?.to ?? 0) : (range?.to ?? now));
  const end = preview ?? pendingEnd ?? range?.to ?? max;
  const min =
    dragBounds?.min ?? Math.min(max - Math.max(48 * HOUR, width * 2), (range?.to ?? max) - width);
  const zone = now ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";

  async function apply(
    selection: ObservationRange | { width: number; lookback: number },
    seekEnd: number | null = null,
  ) {
    setPendingEnd(seekEnd);
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const response = await fetch("/api/observation-time", {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        cache: "no-store",
      });
      if (!response.ok) throw new Error();
      const time: number = await response.json();
      if (!Number.isSafeInteger(time)) throw new Error();
      if (controller.signal.aborted) return;
      setClock({ time, received: performance.now() });
      setWallTime(time);
      // Resolve relative endpoints once. All data requests receive these same absolute bounds.
      const finish = "lookback" in selection ? time - selection.lookback : selection.to;
      const start = "width" in selection ? finish - selection.width : selection.from;
      if (!(start < finish && finish <= time && finish - start <= MAX_WIDTH)) {
        setError("開始は終了より前、終了は現在まで、期間幅は90日以内で指定してください。");
        return;
      }
      setError("");
      setFrom(localInput(start));
      setTo(localInput(finish));
      onChange({ from: start, to: finish });
      if (filters.current?.open) filters.current.close();
    } catch {
      if (!controller.signal.aborted)
        setError("サーバー時刻を取得できませんでした。もう一度お試しください。");
    } finally {
      if (!controller.signal.aborted) setPendingEnd(null);
    }
  }
  function recent(n: number) {
    void apply({
      width: Math.round(n * HOUR),
      lookback: draftEnd === null ? 0 : Math.max(0, max - draftEnd),
    });
  }
  function commit(endTime: number, seekToNow = false) {
    setDragBounds(null);
    if (preview === null) return;
    setPreview(null);
    if (seekToNow || !range)
      void apply({ width, lookback: seekToNow ? 0 : Math.max(0, max - endTime) }, endTime);
    else void apply({ from: endTime - width, to: endTime }, endTime);
  }
  return (
    <section className="observation-range">
      <button
        className="filter-trigger"
        aria-label="観測期間"
        onClick={() => {
          setError("");
          setMode("recent");
          setDraftEnd(null);
          setHours(String(range ? width / HOUR : 1));
          filters.current?.showModal();
        }}
      >
        <Clock size={16} aria-hidden="true" /> 観測期間
      </button>
      <div className="range-panel">
        <dialog
          ref={filters}
          className="filter-dialog"
          aria-label="観測期間"
          onCancel={() => pending.current?.abort()}
        >
          <h2>観測期間</h2>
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
              <div className="preset-row">
                {[1, 6, 24].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={Number(hours) === n}
                    onClick={() => setHours(String(n))}
                  >
                    {n}時間
                  </button>
                ))}
              </div>
              <label>
                直近の時間数
                <input
                  type="number"
                  min="0.001"
                  max="2160"
                  step="any"
                  required
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </label>
              <button>適用</button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void apply({ from: parseObservationDate(from), to: parseObservationDate(to) });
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
          <label className="draft-timeline">
            表示する時間帯
            <input
              type="range"
              aria-label="適用する時間帯"
              min={min}
              max={max}
              step="any"
              disabled={!max}
              value={draftEnd ?? end}
              onChange={(event) => {
                const next = Math.round(Number(event.target.value));
                setDraftEnd(next);
                if (mode === "dates") {
                  const span = parseObservationDate(to) - parseObservationDate(from);
                  setFrom(localInput(next - (span > 0 ? span : width)));
                  setTo(localInput(next));
                }
              }}
            />
          </label>
          <div className="range-scale">
            <span>{now ? stamp(min) : "—"}</span>
            <span>
              {draftEnd ? stamp(draftEnd) : "現在"} {zone}
            </span>
          </div>
          <button
            className="dialog-close"
            aria-label="閉じる"
            onClick={() => {
              pending.current?.abort();
              filters.current?.close();
            }}
          >
            <X size={18} />
          </button>
        </dialog>
        {error && !filters.current?.open && <p role="alert">{error}</p>}
        <details className="timeline" open={!!range}>
          <summary>表示する時間帯</summary>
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
              disabled={live && !clock}
              onPointerDown={() => setDragBounds({ min, max })}
              onChange={(e) => {
                const finish = Math.round(Number(e.target.value));
                pending.current?.abort();
                setPendingEnd(null);
                setPreview(null);
                setError("");
                setFrom(localInput(finish - width));
                setTo(localInput(finish));
                onChange({ from: finish - width, to: finish });
              }}
              onPointerUp={() => setDragBounds(null)}
              onBlur={(e) => commit(Number(e.currentTarget.value))}
              onPointerCancel={() => {
                setPreview(null);
                setDragBounds(null);
              }}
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
              onKeyUp={(e) => commit(Number(e.currentTarget.value), e.key === "End")}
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
                pending.current?.abort();
                setPendingEnd(null);
                onChange(null);
              }}
            >
              最新に戻る
            </button>
          )}
        </details>
      </div>
    </section>
  );
}
