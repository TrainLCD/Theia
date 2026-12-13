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

export function RideLabels({ sessionId }: { sessionId: string }) {
  const [labels, setLabels] = useState<Label[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const url = "/api/thq-ride-labels?" + new URLSearchParams({ sessionId });
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const { rideLabels } = await response.json();
        if (!Array.isArray(rideLabels)) throw Error();
        if (!controller.signal.aborted) setLabels(rideLabels);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("実発着を取得できませんでした");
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
      {error && <p role="alert">{error}</p>}
      {Array.from(visits, ([id, rows]) => (
        <div key={id}>
          {rows[0].stationName ?? `駅 ID ${rows[0].stationId ?? "不明"}`}　
          {rows.map((row) => (
            <span key={row.labelId}>
              {row.kind === "actual_arrival" ? "到着" : "発車"}{" "}
              {new Date(row.timestamp).toLocaleString()}
              {row.cancelled && "（取消済み）"}　
            </span>
          ))}
          <button disabled={busy} onClick={() => toggle(rows[0])}>
            {rows[0].excluded ? "この停車を採点に戻す" : "この停車を採点から除外"}
          </button>
        </div>
      ))}
    </section>
  );
}
