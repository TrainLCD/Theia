import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { RangeReadyContext, useSettledRange } from "#/useSettledRange";
import { RangeControl } from "#/components/RangeControl";
import type { ObservationRange } from "#/observationRange";
import { BatteryView } from "#/components/BatteryView";
import { EngineerView } from "#/components/EngineerView";
import { DEFAULT_FREEZE_QUERY, FreezeView } from "#/components/FreezeView";
import { Header } from "#/components/Header";
import { InteractionsView } from "#/components/InteractionsView";
import { LineFocusView } from "#/components/LineFocusView";
import { LiveStatusBar } from "#/components/LiveStatusBar";
import { MagneticView } from "#/components/MagneticView";
import { MapView } from "#/components/MapView";
import { NetworkView } from "#/components/NetworkView";
import { screens, TabNav } from "#/components/TabNav";
import { buildLineViews, buildMapData, computeKpi, deriveTrain, formatAlerts } from "#/derive";
import type { Filter, View } from "#/types";
import { summarizeTriage, useAlertTriage } from "#/useAlertTriage";
import { useThqFreezes } from "#/useThqFreezes";
import type { FreezeQuery } from "#/useThqFreezes";
import { useThqDevices } from "#/useThqSocket";
import { ViewSettingsProvider } from "#/useViewSetting";
import { formatClock } from "#/utils";

const THQ_EVENTS_PATH = "/api/thq-events";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const [range, setRange] = useState<ObservationRange | null>(null);
  const [view, setView] = useState<View>("network");

  const thq = useThqDevices(THQ_EVENTS_PATH, undefined, range);
  const { devices, alerts, now, lineMetadata } = thq;
  // ログ本文の意味づけ。判定はサーバー経由で後追いに届くので、アラート表示は待たせない。
  const triage = useAlertTriage(alerts);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeLineId, setActiveLineId] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [freezeQuery, setFreezeQuery] = useState<FreezeQuery>(DEFAULT_FREEZE_QUERY);
  // 上流の欠落検出クエリは重いので、タブを一度開くまで取得しない。
  // 一度開いたら以降は常に有効にして、タブを行き来しても再取得しないようにする。
  const [freezeEnabled, setFreezeEnabled] = useState(false);
  const ready = useSettledRange(range);
  const freeze = useThqFreezes(
    range ? { ...freezeQuery, windowMs: range.to - range.from } : freezeQuery,
    freezeEnabled,
    undefined,
    range?.to,
    ready,
  );

  const views = Array.from(devices.values()).map((d) => deriveTrain(d, now, lineMetadata));
  const kpi = computeKpi(views);
  const linesView = buildLineViews(views, lineMetadata);
  const mapData = buildMapData(views, lineMetadata);
  const activeLine = linesView.find((l) => l.meta.id === activeLineId) ?? linesView[0] ?? null;
  const sel = selectedId ? (views.find((t) => t.id === selectedId) ?? null) : null;

  // 端末ごとの判定要約。要修正フィルタ・ヘッダー KPI・端末行のバッジが同じ集計を見る。
  const deviceSummaries = new Map(
    views.map((v) => [
      v.id,
      summarizeTriage(
        v.errors.map((e) => e.key),
        triage.judgements,
      ),
    ]),
  );
  const needsFix = views.filter((v) => (deviceSummaries.get(v.id)?.needsFix ?? 0) > 0).length;

  const table = views
    .filter((t) => {
      if (filter === "alert") return t.isAlert;
      if (filter === "error") return t.status === "error";
      if (filter === "comm") return t.comm !== "ok";
      if (filter === "fix") return (deviceSummaries.get(t.id)?.needsFix ?? 0) > 0;
      return true;
    })
    .sort((a, b) => Number(b.isAlert) - Number(a.isAlert) || a.conf - b.conf);

  const worst = views
    .slice()
    .sort((a, b) => a.conf - b.conf)
    .slice(0, 9);
  const engSel = sel ?? table[0] ?? views[0];

  // now === 0 はマウント前（SSR 含む）。実時刻を描画すると hydration mismatch になるため伏せ字にする。
  const { clock, dateStr } =
    now === 0 ? { clock: "--:--:--", dateStr: "--月--日" } : formatClock(now);

  const dashboard = (
    <ViewSettingsProvider>
      <div
        className="dashboard"
        style={{
          display: "flex",
          flexDirection: "column",
          background: "var(--canvas)",
          color: "var(--ink)",
          overflow: "hidden",
          position: "relative",
        }}
      >
        <Header
          title={screens.find(([id]) => id === view)![1]}
          historical={!!range}
          kpis={{
            running: kpi.running,
            total: kpi.total,
            alerts: kpi.alerts,
            needsFix,
            avgMeters: kpi.avgMeters,
            avgSpeed: kpi.avgSpeed,
          }}
          clock={clock}
          dateStr={dateStr}
        />
        <RangeControl range={range} onChange={setRange} now={now} />
        <TabNav
          view={view}
          onChangeView={(next) => {
            if (next === "freeze") setFreezeEnabled(true);
            setView(next);
          }}
          counts={{ normal: kpi.normal, warn: kpi.warn, err: kpi.err }}
        />
        <div style={{ flex: 1, minHeight: 0, position: "relative" }}>
          {view === "network" && (
            <NetworkView
              onNavigate={setView}
              range={range}
              linesView={linesView}
              sel={sel}
              alerts={formatAlerts(alerts, lineMetadata)}
              triage={triage.judgements}
              onSelectTrain={setSelectedId}
            />
          )}
          {view === "map" && <MapView data={mapData} sel={sel} onSelectTrain={setSelectedId} />}
          {view === "line" && (
            <LineFocusView
              linesView={linesView}
              activeLine={activeLine}
              triage={triage.judgements}
              onSelectLine={setActiveLineId}
              onSelectTrain={setSelectedId}
            />
          )}
          {view === "engineer" && (
            <EngineerView
              table={table}
              worst={worst}
              engSel={engSel}
              filter={filter}
              onFilter={setFilter}
              onSelectTrain={setSelectedId}
              selectedId={selectedId}
              counts={{
                total: kpi.total,
                alerts: kpi.alerts,
                err: kpi.err,
                commBad: kpi.commBad,
                needsFix,
              }}
              triage={triage.judgements}
            />
          )}
          {view === "interactions" && (
            <InteractionsView interactions={thq.interactions} now={now} />
          )}
          {view === "battery" && (
            <BatteryView history={thq.batteryHistory} views={views} now={now} />
          )}
          {view === "magnetic" && <MagneticView range={range} />}
          {view === "freeze" && (
            <FreezeView
              freeze={freeze}
              fixedRange={!!range}
              query={freezeQuery}
              onChangeQuery={setFreezeQuery}
              lineMetadata={lineMetadata}
            />
          )}
        </div>
        {range ? (
          <div role="status" className="px-4 py-1 text-xs">
            {thq.lastError ??
              (thq.connection === "connecting"
                ? "履歴を取得中…"
                : thq.received
                  ? "履歴表示 · 位置 最大1000件、警告・エラー 各40件、操作500件"
                  : "対象期間に観測記録はありません")}
          </div>
        ) : (
          <LiveStatusBar url={THQ_EVENTS_PATH} socket={thq} />
        )}
      </div>
    </ViewSettingsProvider>
  );
  return <RangeReadyContext.Provider value={ready}>{dashboard}</RangeReadyContext.Provider>;
}
