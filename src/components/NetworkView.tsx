import type { ObservationRange } from "../observationRange";
import { ChevronDown } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type {
  FormattedAlert,
  LineMeta,
  LineStationView,
  LineView,
  TrainView,
  TravelDir,
} from "../types";
import { summarizeTrains, triagePriority, type TriageJudgement } from "../useAlertTriage";
import { useViewSetting } from "../useViewSetting";
import { BatteryBadge } from "./BatteryBadge";
import { RideHistoryView } from "./RideHistoryView";
import { Dial } from "./Dial";
import { StationInfoCard } from "./StationInfoCard";
import { TriageBadges, TriageSummaryBadge } from "./TriageBadge";

function travelBorderRadius(dir: TravelDir, nose: number, tail: number): string {
  if (dir === 1) return `${tail}px ${nose}px ${nose}px ${tail}px`;
  if (dir === -1) return `${nose}px ${tail}px ${tail}px ${nose}px`;
  const m = (nose + tail) / 2;
  return `${m}px`;
}

export interface NetworkViewProps {
  range: ObservationRange | null;
  linesView: LineView[];
  sel: TrainView | null;
  alerts: FormattedAlert[];
  /** ログ本文ごとのトリアージ判定。後追いで届くので、無いアラートは時刻順のまま出す。 */
  triage: Map<string, TriageJudgement>;
  onSelectTrain: (id: string | null) => void;
  onNavigate: (view: "engineer" | "map") => void;
}

export function NetworkView({
  range,
  linesView,
  sel,
  alerts,
  triage,
  onSelectTrain,
  onNavigate,
}: NetworkViewProps) {
  const [desktopSession, setDesktopSession] = useState<string | null>(null);
  const [mobileSession, setMobileSession] = useState<string | null>(null);
  const deviceDialog = useRef<HTMLDialogElement>(null);
  const [detailSession, setDetailSession] = useState<string | null>(null);
  const devices = linesView.flatMap((line) => line.devices);
  const measured = devices.filter((device) => device.meters !== null);
  const attention = devices.filter((device) => device.isAlert);
  const avgMeters = measured.length
    ? Math.round(measured.reduce((sum, device) => sum + (device.meters ?? 0), 0) / measured.length)
    : "—";
  const worst = [...measured].sort((a, b) => (b.meters ?? 0) - (a.meters ?? 0)).slice(0, 5);
  return (
    <div className="split-view network-view">
      <div className="network-overview">
        <div className="overview-metrics">
          {[
            ["観測端末", devices.length, "台"],
            [
              "観測路線",
              linesView.filter((line) => line.devices.some((device) => device.lineId !== null))
                .length,
              "路線",
            ],
            ["要確認", attention.length, "台"],
            ["平均測位誤差", avgMeters, "m"],
          ].map(([label, value, unit]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>
                {value} <small>{unit}</small>
              </strong>
            </div>
          ))}
        </div>
        <div className="overview-highlights">
          <section>
            <h2>端末ごとの測位誤差</h2>
            {worst.length ? (
              worst.map((device) => (
                <div className="accuracy-row" key={device.id}>
                  <span>{device.no}</span>
                  <meter
                    min={0}
                    max={Math.max(1, worst[0].meters ?? 1)}
                    value={device.meters ?? 0}
                  />
                  <span>±{device.meters} m</span>
                </div>
              ))
            ) : (
              <p>測位記録はありません</p>
            )}
          </section>
          <section>
            <h2>要確認の端末</h2>
            {attention.length ? (
              attention.slice(0, 5).map((device) => (
                <button key={device.id} onClick={() => onSelectTrain(device.id)}>
                  {device.no} · {device.statusLabel}
                </button>
              ))
            ) : (
              <p>要確認の端末はありません</p>
            )}
          </section>
        </div>
        <div className="overview-actions">
          <button
            disabled={!devices.length}
            onClick={() => {
              onSelectTrain((sel ?? attention[0] ?? devices[0]).id);
              setDetailSession(null);
              deviceDialog.current?.showModal();
            }}
          >
            端末詳細 ›
          </button>
          <button onClick={() => onNavigate("engineer")}>診断 ›</button>
          <button onClick={() => onNavigate("map")}>路線図 ›</button>
        </div>
      </div>
      <div className="device-list">
        <h2 className="list-title">路線別の端末</h2>
        {linesView.length === 0 && <EmptyState />}
        {linesView.map((ln) => (
          <LineStrip
            key={ln.meta.id}
            range={range}
            openSession={mobileSession}
            setOpenSession={setMobileSession}
            ln={ln}
            sel={sel}
            triage={triage}
            onSelectTrain={onSelectTrain}
          />
        ))}
      </div>

      <aside
        className="network-sidebar"
        style={{
          flex: "none",
          borderLeft: "1px solid var(--line)",
          background: "var(--surface)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          className="wide-only"
          hidden={!sel}
          style={{
            flex: "none",
            maxHeight: "65%",
            overflowY: "auto",
            borderBottom: "1px solid var(--line)",
            padding: 16,
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "var(--secondary)",
              letterSpacing: ".14em",
              marginBottom: 12,
            }}
          >
            選択端末
          </div>
          {sel ? (
            <SelectedDevicePanel
              range={range}
              sel={sel}
              openSession={desktopSession}
              setOpenSession={setDesktopSession}
            />
          ) : (
            <SelectedDevicePlaceholder />
          )}
        </div>
        <AlertFeed alerts={alerts} triage={triage} />
      </aside>
      <dialog ref={deviceDialog} className="detail-dialog" aria-label="端末詳細">
        <button className="filter-trigger" onClick={() => deviceDialog.current?.close()}>
          端末一覧へ戻る
        </button>
        <h2>端末詳細</h2>
        {sel ? (
          <SelectedDevicePanel
            range={range}
            sel={sel}
            openSession={detailSession}
            setOpenSession={setDetailSession}
          />
        ) : (
          <EmptyState />
        )}
      </dialog>
    </div>
  );
}

function EmptyState() {
  return (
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
  );
}

function LineStrip({
  openSession,
  setOpenSession,
  range,
  ln,
  sel,
  triage,
  onSelectTrain,
}: {
  openSession: string | null;
  setOpenSession: (session: string | null) => void;
  range: ObservationRange | null;
  ln: LineView;
  sel: TrainView | null;
  triage: Map<string, TriageJudgement>;
  onSelectTrain: (id: string | null) => void;
}) {
  const [hoverStationId, setHoverStationId] = useState<number | null>(null);
  const hoveredStation = ln.stations.find((s) => s.id === hoverStationId) ?? null;
  // 路線に乗っている端末のログをまとめる。件数は alertCount がコード側で数えているので、
  // ここは「その路線で一番重いのは何か」だけを足す。
  const summary = useMemo(() => summarizeTrains(ln.devices, triage), [ln.devices, triage]);
  return (
    <div
      className="device-line"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: 10,
        padding: "13px 16px 14px",
        position: "relative",
      }}
    >
      <div
        className="line-heading"
        style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}
      >
        <span
          style={{
            width: 11,
            height: 11,
            borderRadius: 3,
            background: ln.meta.color,
            boxShadow: `0 0 10px ${ln.meta.color}`,
          }}
        />
        <span style={{ fontSize: 13.5, fontWeight: 700 }}>{ln.meta.name}</span>
        <div style={{ flex: 1 }} />
        <span className="font-mono" style={{ fontSize: 11, color: "var(--secondary)" }}>
          {ln.trainCount} 台
        </span>
        {ln.hasAlert && (
          <span
            className="font-mono"
            style={{
              fontSize: 10.5,
              fontWeight: 600,
              color: "#f59e0b",
              background: "#231803",
              border: "1px solid #4a3508",
              padding: "2px 7px",
              borderRadius: 5,
            }}
          >
            ⚠ {ln.alertCount}
          </span>
        )}
        <TriageSummaryBadge summary={summary} />
      </div>
      <div className="mobile-devices">
        {ln.devices.map((tr) => {
          const expanded = sel?.id === tr.id;
          return (
            <div key={tr.id}>
              <button
                type="button"
                className="device-toggle"
                aria-expanded={expanded}
                onClick={() => onSelectTrain(expanded ? null : tr.id)}
              >
                <span className="device-identity">
                  <strong>{tr.no}</strong>
                  <span>
                    <span style={{ color: tr.statusColor }}>{tr.statusLabel}</span>
                    {tr.nextStation !== "—" && <> · {tr.nextStation}</>}
                  </span>
                </span>
                <span className="device-speed">
                  {tr.speed} <small>km/h</small>
                </span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {expanded && (
                <SelectedDevicePanel
                  range={range}
                  sel={tr}
                  openSession={openSession}
                  setOpenSession={setOpenSession}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="wide-only">
        {" "}
        {ln.stations.length > 0 ? (
          <div style={{ position: "relative", height: 46, margin: "0 6px 28px" }}>
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "50%",
                height: 4,
                transform: "translateY(-50%)",
                borderRadius: 2,
                backgroundImage: `repeating-linear-gradient(90deg, ${ln.meta.color} 0 11px, transparent 11px 22px)`,
                backgroundSize: "22px 100%",
                opacity: 0.3,
                animation: "dashmove 1.1s linear infinite",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "50%",
                height: 1,
                transform: "translateY(-50%)",
                background: ln.meta.color,
                opacity: 0.25,
              }}
            />
            {ln.stations.map((st) => {
              const hovered = hoverStationId === st.id;
              return (
                <div
                  key={st.id}
                  onMouseEnter={() => setHoverStationId(st.id)}
                  onMouseLeave={() => setHoverStationId((cur) => (cur === st.id ? null : cur))}
                  style={{
                    position: "absolute",
                    top: "50%",
                    left: `${st.leftPct}%`,
                    transform: "translate(-50%,-50%)",
                    padding: 4,
                    cursor: "help",
                    zIndex: hovered ? 4 : 1,
                  }}
                >
                  <div
                    style={{
                      width: hovered ? 11 : 8,
                      height: hovered ? 11 : 8,
                      borderRadius: "50%",
                      background: "var(--surface)",
                      border: `2px solid ${hovered ? "var(--ink)" : "#3a4d6e"}`,
                      transition: "width .12s, height .12s, border-color .12s",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      top: "100%",
                      left: "50%",
                      transform: "translateX(-50%) rotate(-32deg)",
                      transformOrigin: "top left",
                      whiteSpace: "nowrap",
                      fontSize: 9.5,
                      color: "var(--secondary)",
                      fontWeight: 500,
                      marginTop: 4,
                      pointerEvents: "none",
                    }}
                  >
                    {st.name}
                  </div>
                </div>
              );
            })}
            {ln.devices.map((tr) => (
              <PositionedDeviceChip
                key={tr.id}
                tr={tr}
                selected={sel?.id === tr.id}
                onClick={() => onSelectTrain(tr.id)}
              />
            ))}
            {hoveredStation && <StationTooltip st={hoveredStation} line={ln.meta} />}
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
              paddingTop: 4,
            }}
          >
            {ln.devices.map((tr) => (
              <DeviceChip
                key={tr.id}
                tr={tr}
                selected={sel?.id === tr.id}
                onClick={() => onSelectTrain(tr.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StationTooltip({ st, line }: { st: LineStationView; line: LineMeta }) {
  const flipX = st.leftPct > 70;
  const offsetX = flipX ? -8 : 8;
  return (
    <div
      style={{
        position: "absolute",
        left: `${st.leftPct}%`,
        bottom: "calc(50% + 10px)",
        transform: `translate(${flipX ? "-100%" : "0"}, 0) translateX(${offsetX}px)`,
        zIndex: 5,
        pointerEvents: "none",
      }}
    >
      <StationInfoCard name={st.name} nameRoman={st.nameRoman} id={st.id} line={line} />
    </div>
  );
}

function PositionedDeviceChip({
  tr,
  selected,
  onClick,
}: {
  tr: TrainView;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${tr.no} · ${tr.statusLabel} · ${tr.dirText}`}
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
            width: 18,
            height: 18,
            borderRadius: "50%",
            border: `2px solid ${tr.statusColor}`,
            transform: "translate(-50%,-50%)",
            animation: "ringPulse 1.6s ease-out infinite",
          }}
        />
      )}
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 1,
          padding: "3px 6px",
          width: 70,
          borderRadius: travelBorderRadius(tr.travelDir, 12, 3),
          background: "var(--surface)",
          border: `1.5px solid ${selected ? "var(--ink)" : tr.statusColor}`,
          boxShadow: `0 0 8px ${tr.glowColor}`,
          transform: `scale(${selected ? 1.15 : 1})`,
          overflow: "hidden",
        }}
      >
        <span
          className="font-mono"
          style={{
            fontSize: 9.5,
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
            gap: 4,
            lineHeight: 1.1,
            minWidth: 0,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: tr.statusColor,
              flex: "none",
            }}
          />
          <span
            className="font-mono"
            style={{
              fontSize: 10,
              fontWeight: 600,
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
    </button>
  );
}

function DeviceChip({
  tr,
  selected,
  onClick,
}: {
  tr: TrainView;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className="text-left"
      onClick={onClick}
      title={`${tr.no} · ${tr.statusLabel} · ${tr.dirText}`}
      style={{
        position: "relative",
        cursor: "pointer",
      }}
    >
      {tr.isAlert && (
        <span
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 18,
            height: 18,
            borderRadius: "50%",
            border: `2px solid ${tr.statusColor}`,
            transform: "translate(-50%,-50%)",
            animation: "ringPulse 1.6s ease-out infinite",
          }}
        />
      )}
      <span
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: 1,
          padding: "3px 8px",
          width: 78,
          borderRadius: travelBorderRadius(tr.travelDir, 14, 3),
          background: "var(--surface)",
          border: `1.5px solid ${selected ? "var(--ink)" : tr.statusColor}`,
          boxShadow: `0 0 8px ${tr.glowColor}`,
          overflow: "hidden",
        }}
      >
        <span
          className="font-mono"
          style={{
            fontSize: 10,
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
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: tr.statusColor,
              flex: "none",
            }}
          />
          <span
            className="font-mono"
            style={{
              fontSize: 10.5,
              color: tr.typeColor,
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
      </span>
    </button>
  );
}

function SelectedDevicePanel({
  sel,
  range,
  openSession,
  setOpenSession,
}: {
  sel: TrainView;
  range: ObservationRange | null;
  openSession: string | null;
  setOpenSession: (session: string | null) => void;
}) {
  return (
    <div
      className="device-detail"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: 11,
        padding: 15,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 14 }}>
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: "var(--surface)",
            background: sel.typeColor,
            padding: "2px 7px",
            borderRadius: 4,
            whiteSpace: "nowrap",
          }}
        >
          {sel.type}
        </span>
        <span className="font-mono" style={{ fontSize: 15, fontWeight: 600 }}>
          {sel.no}
        </span>
        <BatteryBadge tr={sel} />
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 11, color: sel.lineColor, fontWeight: 600 }}>
          ● {sel.lineName}
        </span>
      </div>
      <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
        <Dial value={sel.speed} unit="km/h" pct={sel.speedPct} color="var(--ink)" />
        <Dial
          value={sel.meters != null ? `±${sel.meters}` : "—"}
          unit="精度 m"
          pct={sel.conf}
          color={sel.confColor}
        />
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <div>
            <div style={{ fontSize: 9.5, color: "var(--secondary)" }}>通信</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: sel.commColor }}>
              {sel.commLabel}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 9.5, color: "var(--secondary)" }}>最終受信</div>
            <div style={{ fontSize: 12, color: "var(--ink)" }}>{sel.staleSec}秒前</div>
          </div>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          gap: 8,
          padding: "9px 11px",
          background: "var(--surface)",
          border: "1px solid var(--soft)",
          borderRadius: 8,
          marginBottom: 12,
        }}
      >
        <Cell label="状態">
          {sel.dirGlyph} {sel.dirText}
        </Cell>
        <Cell label="駅 / 区間">{sel.nextStation}</Cell>
      </div>
      {sel.sessionId && (
        <div className="mb-3">
          <button
            type="button"
            className="cursor-pointer text-sm underline"
            aria-expanded={openSession === sel.sessionId}
            onClick={() =>
              setOpenSession(openSession === sel.sessionId ? null : (sel.sessionId ?? null))
            }
          >
            乗車詳細（磁場・気圧）
          </button>
          {openSession === sel.sessionId && (
            <RideHistoryView range={range} key={sel.sessionId} sessionId={sel.sessionId} />
          )}
        </div>
      )}
      {sel.hasErrors ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {sel.errors.map((e) => (
            <div
              key={`${e.code}:${e.label}`}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "7px 9px",
                background: e.bg,
                border: `1px solid ${e.color}`,
                borderRadius: 6,
                minWidth: 0,
              }}
            >
              <span
                className="font-mono"
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: e.color,
                  flex: "none",
                  whiteSpace: "nowrap",
                  lineHeight: 1.35,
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
                  lineHeight: 1.35,
                  overflowWrap: "anywhere",
                  wordBreak: "break-word",
                }}
              >
                {e.label}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            padding: "7px 9px",
            background: "#0c1a13",
            border: "1px solid #1e3a2a",
            borderRadius: 6,
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }} />
          <span style={{ fontSize: 11.5, color: "#86efac" }}>異常なし</span>
        </div>
      )}
    </div>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 9.5, color: "var(--secondary)" }}>{label}</div>
      <div style={{ fontSize: 12, color: "var(--ink)" }}>{children}</div>
    </div>
  );
}

function SelectedDevicePlaceholder() {
  return (
    <div
      style={{
        height: 170,
        border: "1px dashed var(--line)",
        borderRadius: 10,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--secondary)",
        fontSize: 12,
        textAlign: "center",
        lineHeight: 1.7,
      }}
    >
      端末を選択すると
      <br />
      詳細データを表示
    </div>
  );
}

type AlertSort = "time" | "priority";

function AlertFeed({
  alerts,
  triage,
}: {
  alerts: FormattedAlert[];
  triage: Map<string, TriageJudgement>;
}) {
  const [sort, setSort] = useViewSetting<AlertSort>("network.alertSort", "time");
  // 判定は後追いで届くので、重要度順でも未判定のものは最後に落として時刻順を保つ。
  const ordered = useMemo(() => {
    if (sort === "time") return alerts;
    return alerts
      .map((a, i) => ({ a, i, p: triage.get(a.key) }))
      .sort((x, y) => {
        const px = x.p ? triagePriority(x.p) : -1;
        const py = y.p ? triagePriority(y.p) : -1;
        return py - px || x.i - y.i;
      })
      .map((e) => e.a);
  }, [alerts, triage, sort]);

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        padding: "16px 16px 0",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "var(--secondary)",
            letterSpacing: ".14em",
          }}
        >
          アラートフィード
        </span>
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            background: "#ef4444",
            animation: "glowPulse 1.3s infinite",
          }}
        />
        <div style={{ flex: 1 }} />
        <SortToggle sort={sort} onChange={setSort} />
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 7,
          paddingBottom: 16,
        }}
      >
        {ordered.map((a, i) => (
          <AlertItem key={i} a={a} judgement={triage.get(a.key)} />
        ))}
        {ordered.length === 0 && (
          <div style={{ color: "var(--secondary)", fontSize: 11, padding: "16px 4px" }}>
            アラートなし
          </div>
        )}
      </div>
    </div>
  );
}

const SORTS: { key: AlertSort; label: string }[] = [
  { key: "time", label: "新着順" },
  { key: "priority", label: "重要度順" },
];

function SortToggle({ sort, onChange }: { sort: AlertSort; onChange: (next: AlertSort) => void }) {
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {SORTS.map((s) => {
        const active = s.key === sort;
        return (
          <button
            key={s.key}
            type="button"
            onClick={() => onChange(s.key)}
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: active ? "var(--ink)" : "var(--secondary)",
              background: active ? "#17233a" : "transparent",
              border: `1px solid ${active ? "#2b3d5e" : "var(--line)"}`,
              padding: "2px 7px",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

function AlertItem({ a, judgement }: { a: FormattedAlert; judgement?: TriageJudgement }) {
  return (
    <div
      style={{
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
        padding: "9px 11px",
        background: "var(--surface)",
        border: "1px solid var(--line)",
        borderLeft: `3px solid ${a.color}`,
        borderRadius: 7,
        animation: "fadeIn .3s ease",
      }}
    >
      <div className="font-mono" style={{ fontSize: 10, color: "var(--secondary)", paddingTop: 1 }}>
        {a.time}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span
            style={{
              fontSize: 9.5,
              fontWeight: 700,
              color: a.color,
              background: a.tagBg,
              padding: "1px 5px",
              borderRadius: 3,
            }}
          >
            {a.tag}
          </span>
          <span
            className="font-mono"
            style={{ fontSize: 11, color: "var(--ink)", fontWeight: 600 }}
          >
            {a.code}
          </span>
        </div>
        <div
          className="alert-message"
          style={{
            color: "var(--secondary)",
            marginTop: 3,
            overflowWrap: "anywhere",
            wordBreak: "break-word",
            lineHeight: 1.35,
          }}
        >
          {a.label}
        </div>
        <div style={{ fontSize: 10, color: "var(--secondary)", marginTop: 2 }}>
          <span style={{ color: a.lineColor }}>●</span> {a.line} · {a.device}
        </div>
        <details className="mt-1 break-all text-xs text-[var(--secondary)]">
          <summary className="cursor-pointer">調査用 ID</summary>
          <p>イベント　{a.eventId ?? "—"}</p>
          <p>乗車セッション　{a.sessionId ?? "—"}</p>
        </details>
        {judgement && (
          <div style={{ marginTop: 5 }}>
            <TriageBadges judgement={judgement} />
          </div>
        )}
      </div>
    </div>
  );
}
