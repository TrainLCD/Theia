import {
  Activity,
  Battery,
  Magnet,
  Map,
  MapPinOff,
  Menu,
  MonitorSmartphone,
  MousePointerClick,
  Route,
  X,
} from "lucide-react";
import { useRef } from "react";
import type { View } from "../types";

export const screens = [
  ["network", "端末一覧", "路線別の端末とアラート", MonitorSmartphone],
  ["map", "路線マップ", "駅と端末の位置", Map],
  ["line", "路線別詳細", "路線内の端末", Route],
  ["engineer", "端末診断", "通信・測位・エラー", Activity],
  ["interactions", "操作ログ", "イベントの記録", MousePointerClick],
  ["battery", "バッテリー残量", "充電状態と残量推移", Battery],
  ["freeze", "位置ログ欠落", "欠落した区間", MapPinOff],
  ["magnetic", "磁気・停車判定", "磁気併用の比較", Magnet],
] as const;

export function TabNav({
  view,
  onChangeView,
  counts,
}: {
  view: View;
  onChangeView: (view: View) => void;
  counts: { normal: number; warn: number; err: number };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  function items(mobile: boolean) {
    return [screens.slice(0, 3), screens.slice(3)].map((group, index) => (
      <section key={index}>
        <h3>{index === 0 ? "観測" : "診断・分析"}</h3>
        {group.map(([id, label, description, Icon]) => (
          <button
            key={id}
            aria-label={label}
            aria-current={view === id ? "page" : undefined}
            onClick={() => {
              if (mobile) dialog.current?.close();
              onChangeView(id);
            }}
          >
            <Icon size={18} aria-hidden="true" />
            <span>
              {label}
              {mobile && <small>表示内容 {description}</small>}
            </span>
          </button>
        ))}
      </section>
    ));
  }
  return (
    <nav aria-label="表示画面" className="view-navigation">
      <div className="desktop-navigation">
        <small>TrainLCD</small>
        <strong>Theia</strong>
        <button
          className="desktop-menu-trigger"
          aria-haspopup="dialog"
          onClick={() => dialog.current?.showModal()}
        >
          <Menu size={18} />
          画面切替
        </button>
        {items(false)}
        <footer>
          正常 {counts.normal}　警告 {counts.warn}　エラー {counts.err}
        </footer>
      </div>
      <strong className="mobile-brand">Theia</strong>
      <button
        className="menu-trigger"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Menu size={18} />
        画面切替
      </button>
      <dialog ref={dialog} aria-labelledby="navigation-title">
        <header>
          <strong>Theia</strong>
          <button aria-label="閉じる" onClick={() => dialog.current?.close()}>
            <X size={18} />
            閉じる
          </button>
        </header>
        <h2 id="navigation-title">画面切替</h2>
        {items(true)}
      </dialog>
    </nav>
  );
}
