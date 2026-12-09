import type { ReactNode } from "react";

export interface HeaderProps {
  title: string;
  kpis: {
    running: number;
    total: number;
    alerts: number;
    /** アプリ側の修正が要ると判定されたログを抱えている端末の数。判定が届くまでは 0。 */
    needsFix: number;
    avgMeters: number;
    avgSpeed: number;
  };
  historical?: boolean;
  clock: string;
  dateStr: string;
}

export function Header({ title, kpis, clock, dateStr, historical }: HeaderProps) {
  return (
    <header
      className="dashboard-header"
      style={{
        flex: "none",
        display: "flex",
        alignItems: "center",
        background: "linear-gradient(180deg,var(--surface),var(--surface))",
        borderBottom: "1px solid var(--line)",
        zIndex: 5,
      }}
    >
      <h1 className="view-title">{title}</h1>
      <div className="wide-only" style={{ width: 1, height: 30, background: "var(--line)" }} />
      <div className="header-metrics">
        <KpiBlock label="動作中 / 全端末">
          <span className="font-mono" style={{ color: "#22c55e", fontSize: 19, fontWeight: 600 }}>
            {kpis.running}
          </span>
          <span className="font-mono" style={{ color: "var(--secondary)", fontSize: 14 }}>
            {" "}
            / {kpis.total}
          </span>
        </KpiBlock>
        <KpiBlock label="警告">
          <span className="font-mono" style={{ color: "#f59e0b", fontSize: 19, fontWeight: 600 }}>
            {kpis.alerts}
            <span style={{ fontSize: 11, color: "var(--secondary)" }}> 件</span>
          </span>
        </KpiBlock>
        <KpiBlock label="要修正の端末">
          <span
            className="font-mono"
            style={{
              color: kpis.needsFix > 0 ? "#ef4444" : "var(--secondary)",
              fontSize: 19,
              fontWeight: 600,
            }}
          >
            {kpis.needsFix}
            <span style={{ fontSize: 11, color: "var(--secondary)" }}> 台</span>
          </span>
        </KpiBlock>
        <KpiBlock label="平均測位精度">
          <span
            className="font-mono"
            style={{ color: "var(--ink)", fontSize: 19, fontWeight: 600 }}
          >
            {kpis.avgMeters}
            <span style={{ fontSize: 11, color: "var(--secondary)" }}> m</span>
          </span>
        </KpiBlock>
        <KpiBlock label="平均速度">
          <span
            className="font-mono"
            style={{ color: "var(--ink)", fontSize: 19, fontWeight: 600 }}
          >
            {kpis.avgSpeed}
            <span style={{ fontSize: 11, color: "var(--secondary)" }}> km/h</span>
          </span>
        </KpiBlock>
      </div>
      <div className="wide-only" style={{ flex: 1 }} />
      {!historical && <LiveIndicator />}
      <div style={{ textAlign: "right", lineHeight: 1.15 }}>
        <div
          className="font-mono"
          style={{ fontSize: 21, fontWeight: 600, letterSpacing: ".04em" }}
        >
          {clock}
        </div>
        <div style={{ fontSize: 10.5, color: "var(--secondary)" }}>{dateStr}</div>
      </div>
    </header>
  );
}

function LiveIndicator() {
  return (
    <div
      className="header-live"
      style={{
        alignItems: "center",
        gap: 7,
        padding: "5px 11px",
        border: "1px solid #1e3a2a",
        background: "#0c1a13",
        borderRadius: 6,
      }}
    >
      <div
        style={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: "#22c55e",
          animation: "blink 1.4s infinite",
        }}
      />
      <span style={{ fontSize: 11, fontWeight: 600, color: "#4ade80", letterSpacing: ".1em" }}>
        LIVE
      </span>
    </div>
  );
}

function KpiBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="header-metric" style={{ lineHeight: 1.1 }}>
      <div style={{ fontSize: 10, color: "var(--secondary)", letterSpacing: ".08em" }}>{label}</div>
      <div>{children}</div>
    </div>
  );
}
