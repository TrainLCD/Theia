import { useEffect, useState } from "react";

type Label = {
  labelId: string;
  visitId: string;
  stationId: number | null;
  stationName: string | null;
  timestamp: number;
  kind: string;
  cancelled: boolean;
  excluded: boolean;
  visitRevision: number;
};

export function RideLabels({ sessionId, onEdited }: { sessionId: string; onEdited?: () => void }) {
  const [labels, setLabels] = useState<Label[]>([]);
  const [error, setError] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const url = "/api/thq-ride-labels?" + new URLSearchParams({ sessionId });
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const { rideLabels, canEdit } = await response.json();
        if (!Array.isArray(rideLabels)) throw Error();
        if (controller.signal.aborted) return;
        setLoadError(false);
        setCanEdit(canEdit === true);
        setLabels(rideLabels);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [url, revision]);
  useEffect(() => {
    const timer = window.setInterval(() => refresh((n) => n + 1), 15000);
    return () => window.clearInterval(timer);
  }, []);
  async function toggle(label: Label) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: label.visitId,
          disabled: !label.excluded,
          revision: label.visitRevision,
        }),
      });
      if (!response.ok) throw Error();
      onEdited?.();
    } catch {
      setError("採点対象を変更できませんでした");
    } finally {
      setBusy(false);
      refresh((n) => n + 1);
    }
  }
  const visits = new Map<string, Label[]>();
  for (const label of labels) {
    const visit = visits.get(label.visitId) ?? [];
    visit.push(label);
    visits.set(label.visitId, visit);
  }
  return (
    <section>
      <h4>停車ごとの実発着</h4>
      {loadError && <p role="alert">実発着を取得できませんでした</p>}
      {error && <p role="alert">{error}</p>}
      {Array.from(visits, ([id, rows]) => (
        <div key={id}>
          {rows[0].excluded && <strong>採点対象外　</strong>}
          {rows[0].stationName ?? `駅 ID ${rows[0].stationId ?? "不明"}`}　
          {rows.map((row) => (
            <span key={row.labelId}>
              {row.kind === "actual_arrival" ? "到着" : "発車"}{" "}
              {new Date(row.timestamp).toLocaleString()}
              {row.cancelled && "（取消済み）"}　
            </span>
          ))}
          {canEdit && (
            <button
              className="rounded border px-2 py-1"
              disabled={busy || loadError}
              onClick={() => toggle(rows[0])}
            >
              {rows[0].excluded ? "この停車を採点に戻す" : "この停車を採点から除外"}
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
