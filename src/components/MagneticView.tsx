import type { ObservationRange } from "../observationRange";
import { RideHistoryView } from "./RideHistoryView";
import { useEffect, useState } from "react";
import type { StopComparisonResult, StopComparisonSummary } from "../stopComparison";
import { useViewSetting } from "../useViewSetting";

export function MagneticView({ range = null }: { range?: ObservationRange | null }) {
  const [sessionIds, setSessionIds] = useViewSetting<string[]>("magnetic.sessionIds", []);
  const [submission, setSubmission] = useState(0);
  const [labelRevision, setLabelRevision] = useState(0);
  const [draft, setDraft] = useState(() => sessionIds.join(", "));
  const [result, setResult] = useState<StopComparisonResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const params = new URLSearchParams(sessionIds.map((id) => ["sessionId", id]));
      try {
        const response = await fetch(`/api/thq-stop-comparison?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data: StopComparisonResult = await response.json();
        if (!controller.signal.aborted) setResult(data);
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({ error: error instanceof Error ? error.message : "通信に失敗しました。" });
        }
      }
    }
    if (!range) void load();
    return () => controller.abort();
  }, [sessionIds, range, labelRevision]);

  return (
    <section className="absolute inset-0 overflow-auto px-[18px] py-4 text-sm">
      <div className="mx-auto grid max-w-5xl gap-5">
        <h2 className="text-lg font-semibold">磁気併用による停車判定の比較</h2>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            setResult(null);
            setSubmission((n) => n + 1);
            setSessionIds([
              ...new Set(
                draft
                  .split(/[,、]/)
                  .map((id) => id.trim())
                  .filter(Boolean),
              ),
            ]);
          }}
        >
          <label className="grid min-w-0 grow gap-1.5 text-xs text-[#aebdd2]">
            乗車セッション ID
            <input
              className="rounded-md border border-[#2c3f61] bg-[#0c1322] px-3 py-2 font-mono text-sm text-[#e6edf7]"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="空欄で全乗車、複数の ID はカンマ区切り"
            />
          </label>
          <button
            type="submit"
            className="cursor-pointer rounded-md border border-[#2c3f61] bg-[#13233d] px-4 py-2 text-sm font-semibold"
          >
            集計する
          </button>
        </form>
        <div className="break-all text-xs text-[#aebdd2]">
          集計対象　{sessionIds.length ? sessionIds.join("、") : "全乗車"}
        </div>
        {range ? (
          <p>停車判定の比較集計は全期間のみ対応しています。</p>
        ) : result === null ? (
          <p role="status">集計中…</p>
        ) : "error" in result ? (
          <p role="alert" className="text-[#f2b8b8]">
            集計を取得できませんでした。{result.error}
          </p>
        ) : result.summary.totalSegments === 0 ? (
          <p role="status">対象の乗車に停車判定の比較記録はありません。</p>
        ) : (
          <Comparison summary={result.summary} />
        )}
        {sessionIds.length === 1 ? (
          <RideHistoryView
            key={`${sessionIds[0]}:${submission}`}
            range={range}
            sessionId={sessionIds[0]}
            onLabelsEdited={() => {
              setResult(null);
              setLabelRevision((n) => n + 1);
            }}
          />
        ) : (
          <p className="text-xs text-[#aebdd2]">
            乗車セッション ID を 1 件指定すると、磁場・気圧の観測、IMU
            設定と到着判定の履歴を確認できます。
          </p>
        )}
      </div>
    </section>
  );
}

function Comparison({ summary }: { summary: StopComparisonSummary }) {
  const { targetArrivals, labeledSegments } = summary;
  const coverage = [
    ["判定が異なる区間", summary.disagreementSegments],
    ["磁気データ欠測", summary.magneticMissingSegments],
    ["IMU 単独に切り替えた区間", summary.magneticFallbackSegments],
  ] as const;
  return (
    <>
      <section className="rounded-lg border border-[#22324f] bg-[#0c1322] p-4">
        <h3 className="mb-4 font-semibold">
          比較記録　{summary.rides} 乗車・{summary.totalSegments} 区間
        </h3>
        <dl className="grid gap-4 sm:grid-cols-3">
          {coverage.map(([label, count]) => (
            <div key={label}>
              <dt className="mb-1 text-xs text-[#aebdd2]">{label}</dt>
              <dd>
                <span className="font-mono text-lg">{count}</span> 区間
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="rounded-lg border border-[#22324f] bg-[#0c1322] p-4">
          <h3 className="font-semibold">到着検出率</h3>
          <p className="mt-1 mb-4 text-xs text-[#aebdd2]">
            記録した実到着の前後 5 秒以内に停車を検出した割合
          </p>
          {targetArrivals === 0 ? (
            <p>実到着の記録がありません。</p>
          ) : (
            <dl className="grid gap-4">
              {(
                [
                  ["IMU＋磁気", summary.detectedWithMagnetic],
                  ["IMU のみ", summary.detectedWithoutMagnetic],
                ] as const
              ).map(([label, detected]) => {
                const rate = (detected / targetArrivals) * 100;
                return (
                  <div key={label} className="grid grid-cols-[auto_1fr] gap-y-2">
                    <dt>{label}</dt>
                    <dd className="contents">
                      <span className="text-right font-mono">
                        {rate.toFixed(1)}%（{detected} / {targetArrivals} 駅）
                      </span>
                      <span
                        aria-hidden="true"
                        className="col-span-2 h-1.5 overflow-hidden rounded bg-[#1b2740]"
                      >
                        <span className="block h-full bg-[#5199df]" style={{ width: `${rate}%` }} />
                      </span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
        </section>
        <section className="rounded-lg border border-[#22324f] bg-[#0c1322] p-4">
          <h3 className="font-semibold">駅間での誤停車判定</h3>
          <p className="mt-1 mb-4 text-xs text-[#aebdd2]">
            実発車と実到着の両方を記録した {labeledSegments} 区間が対象
          </p>
          {labeledSegments === 0 ? (
            <p>評価できる区間がありません。</p>
          ) : (
            <dl className="grid gap-3">
              <div className="flex justify-between gap-2">
                <dt>磁気の併用で解消</dt>
                <dd className="font-mono">{summary.resolvedFalseStops} 区間</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>磁気の併用で新たに発生</dt>
                <dd className="font-mono">{summary.introducedFalseStops} 区間</dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </>
  );
}
