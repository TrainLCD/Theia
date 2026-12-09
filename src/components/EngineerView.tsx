import { useRef, useMemo, type ReactNode } from "react";
import type { Filter, TrainView } from "../types";
import { summarizeTriage, type TriageJudgement } from "../useAlertTriage";
import { BatteryBadge } from "./BatteryBadge";
import { TriageBadges, TriageSummaryBadge } from "./TriageBadge";

export interface EngineerViewProps {
  table: TrainView[];
  worst: TrainView[];
  engSel: TrainView | undefined;
  filter: Filter;
  onFilter: (f: Filter) => void;
  onSelectTrain: (id: string) => void;
  selectedId: string | null;
  counts: { total: number; alerts: number; err: number; commBad: number; needsFix: number };
  /** ログ本文ごとのトリアージ判定。後追いで届くので、無い端末は従来どおりの表示になる。 */
  triage: Map<string, TriageJudgement>;
}

export function EngineerView({
  table,
  worst,
  engSel,
  filter,
  onFilter,
  onSelectTrain,
  selectedId,
  counts,
  triage,
}: EngineerViewProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLElement>(null);
  function selectDevice(id: string) {
    onSelectTrain(id);
    if (window.matchMedia("(max-width: 899px)").matches) {
      detailsRef.current?.scrollIntoView({ block: "start" });
    }
  }
  return (
    <div className="split-view engineer-view">
      <div
        ref={listRef}
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          padding: "16px 18px",
          gap: 12,
          overflow: "hidden",
        }}
      >
        <FilterBar filter={filter} onFilter={onFilter} counts={counts} />
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            border: "1px solid var(--line)",
            borderRadius: 10,
          }}
        >
          <TableHeader />
          {table.map((tr) => (
            <TableRow
              key={tr.id}
              tr={tr}
              triage={triage}
              selected={tr.id === selectedId}
              onSelect={() => selectDevice(tr.id)}
            />
          ))}
        </div>
      </div>

      <aside
        ref={detailsRef}
        className="engineer-sidebar"
        style={{
          flex: "none",
          borderLeft: "1px solid var(--line)",
          background: "var(--surface)",
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
        }}
      >
        {engSel && <DiagnosticsPanel engSel={engSel} triage={triage} />}
        <button
          type="button"
          className="diagnostic-back"
          onClick={() => listRef.current?.scrollIntoView({ block: "start" })}
        >
          端末一覧へ戻る
        </button>
        <WorstList worst={worst} onSelectTrain={selectDevice} />
      </aside>
    </div>
  );
}

function FilterBar({
  filter,
  onFilter,
  counts,
}: {
  filter: Filter;
  onFilter: (f: Filter) => void;
  counts: { total: number; alerts: number; err: number; commBad: number; needsFix: number };
}) {
  return (
    <div className="diagnostic-filters" style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div
        style={{ fontSize: 12, fontWeight: 600, color: "var(--secondary)", letterSpacing: ".14em" }}
      >
        全端末診断
      </div>
      <div style={{ flex: 1 }} />
      <FilterChip on={filter === "all"} color="var(--ink)" onClick={() => onFilter("all")}>
        すべて {counts.total}
      </FilterChip>
      <FilterChip on={filter === "alert"} color="var(--warning)" onClick={() => onFilter("alert")}>
        警告 {counts.alerts}
      </FilterChip>
      <FilterChip on={filter === "error"} color="var(--danger)" onClick={() => onFilter("error")}>
        エラー {counts.err}
      </FilterChip>
      <FilterChip on={filter === "comm"} color="var(--ink)" onClick={() => onFilter("comm")}>
        通信異常 {counts.commBad}
      </FilterChip>
      <FilterChip on={filter === "fix"} color="var(--danger)" onClick={() => onFilter("fix")}>
        要修正 {counts.needsFix}
      </FilterChip>
    </div>
  );
}

function FilterChip({
  on,
  color,
  onClick,
  children,
}: {
  on: boolean;
  color: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      style={{
        padding: "6px 12px",
        borderRadius: 7,
        border: `1px solid ${on ? "var(--ink)" : "var(--line)"}`,
        background: on ? "var(--soft)" : "var(--surface)",
        color,
        fontFamily: "inherit",
        fontSize: 11.5,
        fontWeight: 600,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

function TableHeader() {
  return (
    <div
      className="diagnostic-columns"
      style={{
        gap: 0,
        position: "sticky",
        top: 0,
        background: "var(--surface)",
        borderBottom: "1px solid var(--line)",
        fontSize: 10,
        color: "var(--secondary)",
        fontWeight: 600,
        letterSpacing: ".06em",
        zIndex: 2,
      }}
    >
      <div style={{ padding: "10px 12px" }}>端末</div>
      <div style={{ padding: "10px 12px" }}>路線</div>
      <div style={{ padding: "10px 12px" }}>速度</div>
      <div style={{ padding: "10px 12px" }}>測位精度</div>
      <div style={{ padding: "10px 12px" }}>通信</div>
      <div style={{ padding: "10px 12px" }}>状態</div>
      <div style={{ padding: "10px 12px" }}>エラーコード</div>
    </div>
  );
}

function TableRow({
  tr,
  triage,
  selected,
  onSelect,
}: {
  tr: TrainView;
  triage: Map<string, TriageJudgement>;
  selected: boolean;
  onSelect: () => void;
}) {
  const summary = useMemo(
    () =>
      summarizeTriage(
        tr.errors.map((e) => e.key),
        triage,
      ),
    [tr.errors, triage],
  );
  return (
    <div
      className="diagnostic-row"
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      onClick={onSelect}
      style={{
        gap: 0,
        borderBottom: "1px solid var(--surface)",
        background: selected ? "var(--soft)" : "transparent",
        cursor: "pointer",
        alignItems: "center",
        fontSize: 11.5,
      }}
    >
      <div
        data-label="端末"
        style={{ padding: "9px 12px", display: "flex", alignItems: "center", gap: 7 }}
      >
        <span
          style={{
            fontSize: 8.5,
            fontWeight: 700,
            color: "var(--surface)",
            background: tr.typeColor,
            padding: "1px 5px",
            borderRadius: 3,
            whiteSpace: "nowrap",
          }}
        >
          {tr.type}
        </span>
        <span className="font-mono" style={{ fontWeight: 600, color: "var(--ink)" }}>
          {tr.no}
        </span>
        <BatteryBadge tr={tr} fontSize={10} />
      </div>
      <div data-label="路線" style={{ padding: "9px 12px", color: "var(--secondary)" }}>
        <span style={{ color: tr.lineColor }}>●</span> {tr.lineName}
      </div>
      <div
        data-label="速度"
        className="font-mono"
        style={{ padding: "9px 12px", color: "var(--ink)" }}
      >
        {tr.speed}
        <span style={{ fontSize: 9.5, color: "var(--secondary)", marginLeft: 3 }}>km/h</span>
      </div>
      <div
        data-label="測位精度"
        style={{ padding: "9px 12px", display: "flex", alignItems: "center", gap: 8 }}
      >
        <div
          style={{
            flex: 1,
            height: 5,
            borderRadius: 3,
            background: "var(--line)",
            overflow: "hidden",
          }}
        >
          <div style={{ width: `${tr.conf}%`, height: "100%", background: tr.confColor }} />
        </div>
        <span className="font-mono" style={{ color: tr.confColor, width: 44 }}>
          {tr.meters != null ? `±${tr.meters}m` : "—"}
        </span>
      </div>
      <div data-label="通信" style={{ padding: "9px 12px", fontWeight: 600, color: tr.commColor }}>
        {tr.commLabel}
      </div>
      <div data-label="状態" style={{ padding: "9px 12px" }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            color: tr.statusColor,
            fontWeight: 600,
            fontSize: 11,
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: tr.statusColor }} />
          {tr.statusLabel}
        </span>
      </div>
      <div data-label="エラーコード" style={{ padding: "9px 12px", fontSize: 10.5, minWidth: 0 }}>
        <div className="font-mono" style={{ color: "var(--secondary)" }}>
          {tr.errorCodes}
        </div>
        {summary.worst != null && (
          <div style={{ marginTop: 4 }}>
            <TriageSummaryBadge summary={summary} />
          </div>
        )}
      </div>
    </div>
  );
}

function DiagnosticsPanel({
  engSel,
  triage,
}: {
  engSel: TrainView;
  triage: Map<string, TriageJudgement>;
}) {
  return (
    <div style={{ padding: 16, borderBottom: "1px solid var(--line)" }}>
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: "var(--secondary)",
          letterSpacing: ".14em",
          marginBottom: 12,
        }}
      >
        選択端末の診断
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 14 }}>
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: "var(--surface)",
            background: engSel.typeColor,
            padding: "2px 7px",
            borderRadius: 4,
            whiteSpace: "nowrap",
          }}
        >
          {engSel.type}
        </span>
        <span className="font-mono" style={{ fontSize: 18, fontWeight: 600 }}>
          {engSel.no}
        </span>
        <BatteryBadge tr={engSel} fontSize={12} />
        <div style={{ flex: 1 }} />
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            color: engSel.statusColor,
            fontWeight: 600,
            fontSize: 12,
          }}
        >
          <span
            style={{ width: 8, height: 8, borderRadius: "50%", background: engSel.statusColor }}
          />
          {engSel.statusLabel}
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
        <DiagTile label="速度">
          <span className="font-mono" style={{ fontSize: 20, fontWeight: 600 }}>
            {engSel.speed}
            <span style={{ fontSize: 10, color: "var(--secondary)" }}> km/h</span>
          </span>
        </DiagTile>
        <DiagTile label="測位精度">
          <span
            className="font-mono"
            style={{ fontSize: 20, fontWeight: 600, color: engSel.confColor }}
          >
            {engSel.meters != null ? `±${engSel.meters}` : "—"}
            <span style={{ fontSize: 10, color: "var(--secondary)" }}> m</span>
          </span>
        </DiagTile>
        <DiagTile label="進行方向">
          <span style={{ fontSize: 18, fontWeight: 600, paddingTop: 2 }}>
            {engSel.dirGlyph} {engSel.dirText}
          </span>
        </DiagTile>
        <DiagTile label="通信状態">
          <span style={{ fontSize: 17, fontWeight: 600, color: engSel.commColor, paddingTop: 2 }}>
            {engSel.commLabel}
          </span>
        </DiagTile>
      </div>
      <div
        style={{ fontSize: 10, color: "var(--secondary)", marginBottom: 7, letterSpacing: ".08em" }}
      >
        検出されたエラー / 警告
      </div>
      {engSel.hasErrors ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {engSel.errors.map((e) => (
            <div
              key={e.key}
              style={{
                display: "flex",
                alignItems: "flex-start",
                flexWrap: "wrap",
                gap: 9,
                padding: "9px 10px",
                background: e.bg,
                border: `1px solid ${e.color}`,
                borderRadius: 7,
                minWidth: 0,
              }}
            >
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 700,
                  color: e.color,
                  border: `1px solid ${e.color}`,
                  padding: "1px 5px",
                  borderRadius: 3,
                  flex: "none",
                  whiteSpace: "nowrap",
                  lineHeight: 1.4,
                }}
              >
                {e.sev}
              </span>
              <span
                className="font-mono"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: e.color,
                  flex: "none",
                  whiteSpace: "nowrap",
                  lineHeight: 1.4,
                }}
              >
                {e.code}
              </span>
              <span
                style={{
                  fontSize: 11.5,
                  color: "var(--ink)",
                  flex: 1,
                  minWidth: 0,
                  lineHeight: 1.4,
                  overflowWrap: "anywhere",
                  wordBreak: "break-word",
                }}
              >
                {e.label}
              </span>
              {triage.has(e.key) && (
                <div style={{ flex: "0 0 100%" }}>
                  <TriageBadges judgement={triage.get(e.key)!} />
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            padding: "9px 10px",
            background: "#0c1a13",
            border: "1px solid #1e3a2a",
            borderRadius: 7,
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }} />
          <span style={{ fontSize: 11.5, color: "#86efac" }}>エラーなし</span>
        </div>
      )}
    </div>
  );
}

function DiagTile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      style={{
        padding: 11,
        background: "var(--surface)",
        border: "1px solid var(--soft)",
        borderRadius: 8,
      }}
    >
      <div style={{ fontSize: 9.5, color: "var(--secondary)" }}>{label}</div>
      <div>{children}</div>
    </div>
  );
}

function WorstList({
  worst,
  onSelectTrain,
}: {
  worst: TrainView[];
  onSelectTrain: (id: string) => void;
}) {
  return (
    <div style={{ padding: 16 }}>
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: "var(--secondary)",
          letterSpacing: ".14em",
          marginBottom: 12,
        }}
      >
        測位精度が低い順
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {worst.map((w) => (
          <div key={w.id} onClick={() => onSelectTrain(w.id)} style={{ cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
              <span className="font-mono" style={{ fontSize: 10.5, color: "var(--secondary)" }}>
                {w.no} <span style={{ color: w.lineColor }}>●</span>
              </span>
              <span
                className="font-mono"
                style={{ fontSize: 10.5, color: w.confColor, fontWeight: 600 }}
              >
                {w.meters != null ? `±${w.meters}m` : "—"}
              </span>
            </div>
            <div
              style={{ height: 6, borderRadius: 3, background: "var(--line)", overflow: "hidden" }}
            >
              <div style={{ width: `${w.conf}%`, height: "100%", background: w.confColor }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
