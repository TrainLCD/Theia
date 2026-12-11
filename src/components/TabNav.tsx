import type { ReactNode } from "react";
import type { View } from "../types";

export interface TabNavProps {
  view: View;
  onChangeView: (v: View) => void;
  counts: { normal: number; warn: number; err: number };
}

const screens: { view: View; label: string }[] = [
  { view: "network", label: "端末一覧" },
  { view: "map", label: "路線マップ" },
  { view: "line", label: "路線別詳細" },
  { view: "engineer", label: "端末診断" },
  { view: "interactions", label: "操作ログ" },
  { view: "battery", label: "バッテリー残量" },
  { view: "freeze", label: "位置ログ欠落" },
  { view: "magnetic", label: "磁気・停車判定" },
];

export function TabNav({ view, onChangeView, counts }: TabNavProps) {
  const navColor = (v: View) => (view === v ? "#e6edf7" : "#6b7d9c");
  return (
    <nav
      aria-label="表示画面"
      className="screen-nav"
      style={{
        flex: "none",
        display: "flex",
        alignItems: "stretch",
        overflowX: "auto",
        whiteSpace: "nowrap",
        gap: 2,
        background: "#0a101d",
        borderBottom: "1px solid #1e2c44",
      }}
    >
      <label className="screen-picker">
        <span>表示画面</span>
        <select
          value={view}
          onChange={(event) => {
            const screen = screens.find((item) => item.view === event.target.value);
            if (screen) onChangeView(screen.view);
          }}
        >
          {screens.map((screen) => (
            <option key={screen.view} value={screen.view}>
              {screen.label}
            </option>
          ))}
        </select>
      </label>
      {screens.map((screen) => (
        <NavButton
          key={screen.view}
          active={view === screen.view}
          color={navColor(screen.view)}
          onClick={() => onChangeView(screen.view)}
        >
          {screen.label}
        </NavButton>
      ))}
      <div className="wide-only" style={{ flex: 1 }} />
      <div className="screen-legend font-mono">
        <Legend color="#22c55e" label={`正常 ${counts.normal}`} />
        <Legend color="#f59e0b" label={`警告 ${counts.warn}`} />
        <Legend color="#ef4444" label={`エラー ${counts.err}`} />
      </div>
    </nav>
  );
}

function NavButton({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean;
  color: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      style={{
        position: "relative",
        background: "transparent",
        border: "none",
        color,
        fontFamily: "inherit",
        fontSize: 13,
        fontWeight: 600,
        padding: "0 18px",
        cursor: "pointer",
        alignItems: "center",
        gap: 8,
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: 2, background: color }} />
      {children}
      {active && (
        <span
          style={{
            position: "absolute",
            left: 10,
            right: 10,
            bottom: 0,
            height: 2,
            background: "#e6edf7",
            borderRadius: 2,
          }}
        />
      )}
    </button>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 6, color: "#8597b3" }}>
      <span style={{ width: 9, height: 9, borderRadius: "50%", background: color }} />
      {label}
    </span>
  );
}
