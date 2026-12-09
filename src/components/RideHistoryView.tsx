import { RangeReadyContext } from "../useSettledRange";
import { rangeParams, type ObservationRange } from "../observationRange";
import { useContext, useEffect, useRef, useState } from "react";
import type { ArrivalDecision, RideHistory } from "../rideHistory";

const outcomes: Record<string, string> = {
  RUNNING: "走行",
  WAITING: "待機",
  GAP_RESET: "欠測でリセット",
  STOP_DETECTED: "停車検出",
  BEFORE_ARRIVAL_WINDOW: "到着判定の時間枠より前",
  ARRIVAL_HELD: "分類による到着を保留",
  ARRIVAL_APPLIED: "分類による到着を採用",
  DISTANCE_ARRIVAL_HELD: "距離による到着を保留",
  DISTANCE_ARRIVAL_APPLIED: "距離による到着を採用",
};
const reasons: Record<string, string> = {
  MOVING: "移動中",
  AUTO_MODE: "自動モード",
  ROUTE_CHANGED: "経路変更",
  MANUAL_CORRECTION: "手動補正",
  FRESH_LOCATION: "新しい測位あり",
};
function value(v: string | number | boolean | null | undefined, unit = "") {
  if (v == null) return "—";
  if (typeof v === "boolean") return v ? "はい" : "いいえ";
  return String(v) + unit;
}
function SensorSummary({ history }: { history: RideHistory }) {
  const magnetic = history.decisions?.find((row) => row.evidence?.observation?.magneticSd != null);
  const decision = history.decisions?.find((row) => row.evidence?.barometer?.pressureHpa != null);
  const event = history.pressure?.find((row) => typeof row.properties?.pressureHpa === "number");
  const evidence = decision?.evidence?.barometer;
  const eventSample = event?.properties?.sampleSensorMs;
  const decisionSample = evidence?.sampleSensorMs;
  const useEvent =
    event &&
    (!decision ||
      (eventSample != null && decisionSample != null
        ? eventSample >= decisionSample
        : event.timestamp >= Date.parse(decision.occurredAt)));
  const pressure = useEvent ? event.properties : evidence;
  return (
    <section aria-label="磁場・気圧の直近の観測" className="mb-4 grid gap-3 sm:grid-cols-2">
      <div>
        <h4 className="font-semibold">磁場強度の標準偏差</h4>
        {magnetic ? (
          <>
            <p>{value(magnetic.evidence?.observation?.magneticSd, " µT")}</p>
            <p>判定時刻　{new Date(magnetic.occurredAt).toLocaleString()}</p>
            <p>判定のセンサー時刻　{value(magnetic.evidence?.sensorMs, " ms")}</p>
          </>
        ) : (
          <p>
            {history.decisions === null ||
            history.decisions.some((row) => row.evidence === undefined)
              ? "磁場の観測情報を取得できませんでした。"
              : "観測記録はありません。"}
          </p>
        )}
      </div>
      <div>
        <h4 className="font-semibold">絶対気圧</h4>
        {pressure ? (
          <>
            <p>{value(pressure.pressureHpa, " hPa")}</p>
            <p>15秒間の気圧差（最大−最小）　{value(pressure.rangeHpa, " hPa")}</p>
            <p>
              {useEvent ? "イベント時刻" : "判定時刻"}　
              {new Date(useEvent ? event.timestamp : decision!.occurredAt).toLocaleString()}
            </p>
            <p>サンプルのセンサー時刻　{value(pressure.sampleSensorMs, " ms")}</p>
          </>
        ) : (
          <p>
            {history.pressure == null ||
            history.decisions === null ||
            history.decisions.some(
              (row) =>
                row.evidence === undefined ||
                (row.evidence != null && row.evidence.barometer === undefined),
            )
              ? "気圧の履歴をすべて取得できませんでした。"
              : "観測記録はありません。"}
          </p>
        )}
      </div>
    </section>
  );
}

function Decision({ row }: { row: ArrivalDecision }) {
  const e = row.evidence,
    o = e?.observation,
    b = e?.barometer;
  const fields = [
    ["停車 ID", row.stopId],
    ["イベント ID", row.eventId],
    ["記録時刻", row.recordedAt],
    ["端末環境", [row.platform, row.channel, row.appVersion].filter(Boolean).join(" / ") || "—"],
    ["起点駅 ID", value(row.originStationId)],
    ["対象駅 ID", value(row.targetStationId)],
    ["保留理由", row.holdReason ? (reasons[row.holdReason] ?? row.holdReason) : "—"],
    ["ETA", value(row.etaSeconds, " 秒")],
    ["経過", value(row.elapsedSeconds, " 秒")],
    ["測位からの経過", value(row.fixAgeMs, " ms")],
    ["測位精度", value(row.fixAccuracyMeters, " m")],
    ["有効速度", value(row.fixSpeedMps, " m/s")],
    ["センサー時刻", value(e?.sensorMs, " ms")],
    ["採用状態", value(e?.phase)],
    ["磁気併用", value(e?.magneticGuidance)],
    ["磁気観測", value(o?.magneticObserved)],
    ["磁場強度の標準偏差", value(o?.magneticSd, " µT")],
    ["磁気による実際の棄却", value(o?.guardedMagneticVeto)],
    ["比較用の棄却根拠", value(o?.vetoEvidence)],
    ["IMU 単独", value(o?.baseline)],
    ["磁気比較", value(o?.magnetic)],
    ["再発車ガード", value(o?.guardedRestart)],
    ["停車確率（0〜1）", value(o?.stopProbability)],
    ["気圧観測状態", value(b?.status)],
    ["気圧サンプル時刻", value(b?.sampleSensorMs, " ms")],
    ["絶対気圧", value(b?.pressureHpa, " hPa")],
    ["15秒間の気圧差（最大−最小）", value(b?.rangeHpa, " hPa")],
  ];
  return (
    <details className="min-w-0 border-t border-[var(--line)] py-2">
      <summary className="cursor-pointer">
        {new Date(row.occurredAt).toLocaleString()}　{outcomes[row.outcome] ?? row.outcome}
      </summary>
      <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {fields.map(([label, text]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-[var(--secondary)]">{label}</dt>
            <dd className="break-all">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function RideHistoryView({
  sessionId,
  range,
}: {
  sessionId: string;
  range?: ObservationRange | null;
}) {
  const decisionsDialog = useRef<HTMLDialogElement>(null);
  const ready = useContext(RangeReadyContext);
  const [result, setResult] = useState<{
    sessionId: string;
    range: typeof range;
    data: RideHistory;
  } | null>(null);
  const matching = result?.sessionId === sessionId && result.range === range;
  let history = matching ? result.data : null;
  if (!matching && range && result?.sessionId === sessionId) {
    const includes = (time: number) => range.from <= time && time < range.to;
    history = {
      settings: result.data.settings?.filter((row) => includes(row.timestamp)) ?? null,
      pressure: result.data.pressure?.filter((row) => includes(row.timestamp)) ?? null,
      decisions:
        result.data.decisions?.filter((row) => includes(Date.parse(row.occurredAt))) ?? null,
    };
  }
  useEffect(() => {
    if (!ready) return;
    const setHistory = (data: RideHistory) => setResult({ sessionId, range, data });
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(
          `/api/thq-ride-history?${new URLSearchParams({ sessionId, ...(range ? rangeParams(range) : {}) })}`,
          {
            signal: controller.signal,
          },
        );
        if (!res.ok) throw new Error();
        const data: RideHistory = await res.json();
        if (!controller.signal.aborted) setHistory(data);
      } catch {
        if (!controller.signal.aborted)
          setHistory({ settings: null, decisions: null, pressure: null });
      }
    }
    void load();
    return () => controller.abort();
  }, [sessionId, range, ready]);
  return (
    <section className="min-w-0 rounded-lg border border-[var(--line)] p-4">
      <h3 className="detail-heading">乗車詳細</h3>
      <p className="session-identifier">乗車 {sessionId}</p>
      <p className="mb-3 text-xs text-[var(--secondary)]">
        直近100件の履歴から表示。センサー時刻は端末起動からの経過時間。— は記録なし。
      </p>
      {!matching && <p role="status">履歴を取得中…</p>}
      {history && (
        <>
          <h4 className="section-heading">磁場・気圧の観測</h4>
          <SensorSummary history={history} />
          <h4 className="font-semibold">IMU 設定の観測履歴</h4>
          {history.settings === null ? (
            <p>設定履歴を取得できませんでした。</p>
          ) : history.settings.length === 0 ? (
            <p>設定の観測記録はありません。</p>
          ) : (
            history.settings.map(({ id, timestamp, properties: p }) => (
              <p key={id} className="border-t border-[var(--line)] py-2">
                {new Date(timestamp).toLocaleString()}　{value(p?.reason)} #{value(p?.sequence)}
                <br />
                IMU 有効 {value(p?.imuEnabled)} ／ 磁気の設定 {value(p?.magneticPreference)} ／
                磁気の実効設定 {value(p?.magneticEnabled)}
              </p>
            ))
          )}
          <button className="filter-trigger" onClick={() => decisionsDialog.current?.showModal()}>
            判定履歴を開く
          </button>
          <dialog className="detail-dialog" aria-label="判定履歴" ref={decisionsDialog}>
            <button className="filter-trigger" onClick={() => decisionsDialog.current?.close()}>
              乗車詳細へ戻る
            </button>
            <h2>判定履歴</h2>
            <p className="session-identifier">乗車 {sessionId}</p>
            <h4 className="section-heading">到着判定の履歴</h4>
            {history.decisions === null ? (
              <p>判定履歴を取得できませんでした。</p>
            ) : history.decisions.length === 0 ? (
              <p>停車・到着判定の記録はありません。</p>
            ) : (
              history.decisions.map((row) => <Decision key={row.eventId} row={row} />)
            )}
          </dialog>
        </>
      )}
    </section>
  );
}
