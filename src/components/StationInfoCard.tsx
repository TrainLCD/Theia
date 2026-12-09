import type { LineMeta } from "../types";

export interface StationInfoCardProps {
  name: string;
  nameRoman: string | null;
  id: number;
  line: LineMeta;
}

export function StationInfoCard({ name, nameRoman, id, line }: StationInfoCardProps) {
  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: 8,
        padding: "9px 12px",
        backdropFilter: "blur(8px)",
        boxShadow: "var(--card-shadow)",
        minWidth: 150,
        whiteSpace: "nowrap",
      }}
    >
      <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)", lineHeight: 1.2 }}>
        {name}
      </div>
      {nameRoman && (
        <div
          className="font-mono"
          style={{ fontSize: 10, color: "var(--secondary)", marginTop: 2, lineHeight: 1.2 }}
        >
          {nameRoman}
        </div>
      )}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          marginTop: 8,
          paddingTop: 8,
          borderTop: "1px solid var(--line)",
          fontSize: 11,
        }}
      >
        <span
          style={{ width: 9, height: 9, borderRadius: 2, background: line.color, flex: "none" }}
        />
        <span
          style={{
            color: "var(--ink)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            flex: 1,
          }}
        >
          {line.name}
        </span>
      </div>
      <div className="font-mono" style={{ fontSize: 10, color: "var(--secondary)", marginTop: 4 }}>
        ID {id}
      </div>
    </div>
  );
}
