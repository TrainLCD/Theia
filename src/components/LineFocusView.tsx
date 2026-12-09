import { useMemo } from "react";
import type { LineView, TrainView, TravelDir } from "../types";
import { summarizeTriage, summarizeTrains, type TriageJudgement } from "../useAlertTriage";
import { BatteryBadge } from "./BatteryBadge";
import { TriageSummaryBadge } from "./TriageBadge";

function travelBorderRadius(dir: TravelDir, nose: number, tail: number): string {
  if (dir === 1) return `${tail}px ${nose}px ${nose}px ${tail}px`;
  if (dir === -1) return `${nose}px ${tail}px ${tail}px ${nose}px`;
  const m = (nose + tail) / 2;
  return `${m}px`;
}

export interface LineFocusViewProps {
  linesView: LineView[];
  activeLine: LineView | null;
  /** ログ本文ごとのトリアージ判定。後追いで届くので、無い路線は従来どおりの表示になる。 */
  triage: Map<string, TriageJudgement>;
  onSelectLine: (id: number) => void;
  onSelectTrain: (id: string) => void;
}

export function LineFocusView({
  linesView,
  activeLine,
  triage,
  onSelectLine,
  onSelectTrain,
}: LineFocusViewProps) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        padding: "16px 18px",
        gap: 14,
        overflowY: "auto",
        background: "radial-gradient(1200px 600px at 70% -10%, var(--surface), var(--canvas))",
      }}
    >
      <LineTabs linesView={linesView} activeLine={activeLine} onSelectLine={onSelectLine} />
      {activeLine ? (
        <>
          <LineMap activeLine={activeLine} triage={triage} onSelectTrain={onSelectTrain} />
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "var(--secondary)",
              letterSpacing: ".14em",
            }}
          >
            動作中端末 — 速度 / 測位精度
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr)",
              gap: 13,
            }}
          >
            {activeLine.devices.map((tr) => (
              <TrainCard
                key={tr.id}
                tr={tr}
                triage={triage}
                onSelect={() => onSelectTrain(tr.id)}
              />
            ))}
            {activeLine.devices.length === 0 && (
              <div
                style={{
                  padding: 28,
                  border: "1px dashed var(--line)",
                  borderRadius: 10,
                  color: "var(--secondary)",
                  fontSize: 12,
                  textAlign: "center",
                }}
              >
                この路線の端末は未受信
              </div>
            )}
          </div>
        </>
      ) : (
        <div
          style={{
            padding: 32,
            border: "1px dashed var(--line)",
            borderRadius: 10,
            color: "var(--secondary)",
            fontSize: 12,
            textAlign: "center",
            lineHeight: 1.7,
          }}
        >
          表示できる端末の観測記録はありません
        </div>
      )}
    </div>
  );
}

function LineTabs({
  linesView,
  activeLine,
  onSelectLine,
}: {
  linesView: LineView[];
  activeLine: LineView | null;
  onSelectLine: (id: number) => void;
}) {
  if (linesView.length === 0) return null;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {linesView.map((ln) => {
        const active = activeLine ? ln.meta.id === activeLine.meta.id : false;
        return (
          <button
            key={ln.meta.id}
            onClick={() => onSelectLine(ln.meta.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 14px",
              borderRadius: 8,
              border: `1px solid ${active ? "var(--ink)" : "var(--line)"}`,
              background: active ? "var(--soft)" : "var(--surface)",
              color: "var(--ink)",
              fontFamily: "inherit",
              fontSize: 12.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: 3, background: ln.meta.color }} />
            {ln.meta.name}
            <span className="font-mono" style={{ fontSize: 10.5, color: "var(--secondary)" }}>
              {ln.trainCount}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function LineMap({
  activeLine,
  triage,
  onSelectTrain,
}: {
  activeLine: LineView;
  triage: Map<string, TriageJudgement>;
  onSelectTrain: (id: string) => void;
}) {
  const hasStations = activeLine.stations.length > 0;
  const summary = useMemo(
    () => summarizeTrains(activeLine.devices, triage),
    [activeLine.devices, triage],
  );
  return (
    <div
      className="line-diagram"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: 12,
        padding: "22px 30px 14px",
        position: "relative",
      }}
    >
      <div
        className="line-heading"
        style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 34 }}
      >
        <span
          style={{
            width: 13,
            height: 13,
            borderRadius: 4,
            background: activeLine.meta.color,
            boxShadow: `0 0 12px ${activeLine.meta.color}`,
          }}
        />
        <span style={{ fontSize: 17, fontWeight: 700 }}>{activeLine.meta.name}</span>
        <span className="font-mono" style={{ fontSize: 11, color: "var(--secondary)" }}>
          {activeLine.trainCount} 台{hasStations ? ` · ${activeLine.stations.length}駅` : ""}
          {activeLine.alertCount > 0 ? ` · ⚠ ${activeLine.alertCount}` : ""}
        </span>
        <TriageSummaryBadge summary={summary} />
      </div>
      {hasStations ? (
        <div className="station-scroll" tabIndex={0} role="region" aria-label="駅と端末の位置">
          <div
            className="station-track"
            style={
              {
                position: "relative",
                height: 46,
                margin: "0 14px 40px",
                "--track-width": Math.max(1, activeLine.stations.length - 1) * 92 + "px",
              } as React.CSSProperties
            }
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "50%",
                height: 6,
                transform: "translateY(-50%)",
                borderRadius: 3,
                backgroundImage: `repeating-linear-gradient(90deg, ${activeLine.meta.color} 0 11px, transparent 11px 22px)`,
                backgroundSize: "22px 100%",
                opacity: 0.34,
                animation: "dashmove 1.1s linear infinite",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "50%",
                height: 2,
                transform: "translateY(-50%)",
                background: activeLine.meta.color,
                opacity: 0.3,
              }}
            />
            {activeLine.stations.map((st) => (
              <StationMarker key={st.id} name={st.name} leftPct={st.leftPct} />
            ))}
            {activeLine.devices.map((tr) => (
              <TrainBadge key={tr.id} tr={tr} onClick={() => onSelectTrain(tr.id)} />
            ))}
          </div>
        </div>
      ) : (
        <div style={{ color: "var(--secondary)", fontSize: 11, padding: "12px 0 18px" }}>
          駅情報を読み込み中…
        </div>
      )}
    </div>
  );
}

function StationMarker({ name, leftPct }: { name: string; leftPct: number }) {
  return (
    <div
      style={{
        position: "absolute",
        top: "50%",
        transform: "translateX(-50%)",
        left: `${leftPct}%`,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%,-50%)",
          width: 11,
          height: 11,
          borderRadius: "50%",
          background: "var(--surface)",
          border: "2.5px solid var(--secondary)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 18,
          left: "50%",
          transform: "translateX(-50%) rotate(-32deg)",
          transformOrigin: "top left",
          whiteSpace: "nowrap",
          fontSize: 10.5,
          color: "var(--secondary)",
          fontWeight: 500,
        }}
      >
        {name}
      </div>
    </div>
  );
}

function TrainBadge({ tr, onClick }: { tr: TrainView; onClick: () => void }) {
  return (
    <div
      onClick={onClick}
      style={{
        position: "absolute",
        top: "50%",
        left: `${tr.leftPct}%`,
        transform: "translate(-50%,-50%)",
        transition: "left .9s linear",
        cursor: "pointer",
        zIndex: 3,
      }}
    >
      {tr.isAlert && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 22,
            height: 22,
            borderRadius: "50%",
            border: `2px solid ${tr.statusColor}`,
            transform: "translate(-50%,-50%)",
            animation: "ringPulse 1.6s ease-out infinite",
          }}
        />
      )}
      <div
        title={tr.no}
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 1,
          padding: "3px 8px",
          width: 86,
          borderRadius: travelBorderRadius(tr.travelDir, 14, 3),
          background: "var(--surface)",
          border: `1.5px solid ${tr.statusColor}`,
          boxShadow: `0 0 10px ${tr.glowColor}`,
          overflow: "hidden",
        }}
      >
        <span
          className="font-mono"
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: "var(--ink)",
            lineHeight: 1.1,
            display: "block",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            maxWidth: "100%",
          }}
        >
          {tr.no}
        </span>
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: 5,
            lineHeight: 1.1,
            minWidth: 0,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: tr.statusColor,
              flex: "none",
            }}
          />
          <span
            className="font-mono"
            style={{
              fontSize: 10.5,
              color: "var(--ink)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              minWidth: 0,
            }}
          >
            {tr.speed}
            <span style={{ fontSize: 8.5, color: "var(--secondary)", marginLeft: 2 }}>km/h</span>
          </span>
        </span>
      </div>
    </div>
  );
}

function TrainCard({
  tr,
  triage,
  onSelect,
}: {
  tr: TrainView;
  triage: Map<string, TriageJudgement>;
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
    <button className="line-device-row" onClick={onSelect}>
      <span>
        <strong>{tr.no}</strong>
        <small>
          {tr.nextStation} · {tr.type}
        </small>
      </span>
      <span>
        {tr.speed} <small>km/h</small>
      </span>
      <span>
        {tr.meters == null ? "—" : `±${tr.meters}`} <small>m</small>
      </span>
      <span>{tr.commLabel}</span>
      <BatteryBadge tr={tr} />
      <TriageSummaryBadge summary={summary} />
      {tr.hasErrors && <small>{tr.errors.map((error) => error.label).join(" · ")}</small>}
    </button>
  );
}
