import type { ThqConnectionState, ThqSocketState } from "../useThqSocket";

const STATE_LABEL: Record<ThqConnectionState, string> = {
  connecting: "接続中",
  open: "接続済み",
  closed: "切断",
  error: "エラー",
};

const STATE_COLOR: Record<ThqConnectionState, string> = {
  connecting: "#f59e0b",
  open: "#22c55e",
  closed: "var(--secondary)",
  error: "#ef4444",
};

export interface LiveStatusBarProps {
  url: string;
  socket: ThqSocketState;
}

export function LiveStatusBar({ url, socket }: LiveStatusBarProps) {
  const color = STATE_COLOR[socket.connection];
  const label = STATE_LABEL[socket.connection];

  const latest = formatLatest(socket);

  return (
    <div
      className="live-status"
      style={{
        minHeight: 26,
        flex: "none",
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "0 16px",
        background: "var(--surface)",
        borderTop: "1px solid var(--line)",
        fontSize: 11,
        color: "var(--secondary)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            background: color,
            animation: socket.connection === "open" ? "blink 1.6s infinite" : undefined,
          }}
        />
        <span style={{ fontWeight: 600, color, letterSpacing: ".08em" }}>THQ · {label}</span>
      </div>
      <span className="wide-only font-mono" style={{ fontSize: 10.5, color: "var(--secondary)" }}>
        {url}
      </span>
      <span style={{ width: 1, height: 14, background: "var(--line)" }} />
      <span style={{ fontSize: 10.5 }}>
        受信{" "}
        <span className="font-mono" style={{ color: "var(--ink)" }}>
          {socket.received}
        </span>{" "}
        件
      </span>
      {latest && (
        <>
          <span style={{ width: 1, height: 14, background: "var(--line)" }} />
          <span
            className="font-mono"
            style={{
              fontSize: 10.5,
              color: "var(--secondary)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              flex: 1,
              minWidth: 0,
            }}
          >
            {latest}
          </span>
        </>
      )}
      {!latest && <div style={{ flex: 1 }} />}
      {socket.lastError && (
        <span
          className="font-mono"
          style={{
            fontSize: 10.5,
            color: "#fca5a5",
            background: "#1f0d0d",
            border: "1px solid #4a1818",
            padding: "1px 6px",
            borderRadius: 4,
            maxWidth: 360,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
          title={socket.lastError}
        >
          {socket.lastError}
        </span>
      )}
    </div>
  );
}

function formatLatest(s: ThqSocketState): string | null {
  const loc = s.latestLocation;
  const log = s.latestLog;
  if (!loc && !log) return null;
  const pickLoc = loc && (!log || loc.timestamp >= log.timestamp);
  if (pickLoc && loc) {
    const acc = loc.coords.accuracy != null ? `±${loc.coords.accuracy.toFixed(1)}m` : "—";
    const spd = loc.coords.speed != null ? `${loc.coords.speed.toFixed(1)}km/h` : "—";
    return `LOC ${loc.device} · L${loc.line_id}${loc.station_id ? ` S${loc.station_id}` : ""} · ${loc.state} · ${acc} · ${spd}`;
  }
  if (log) {
    return `LOG ${log.device ?? "匿名"} · ${log.log.level.toUpperCase()} · ${log.log.message}`;
  }
  return null;
}
