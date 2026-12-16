import { useEffect, useRef, useState } from "react";

export function UpdatePrompt() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const requested = useRef<ServiceWorker | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const workers = navigator.serviceWorker;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    function controllerChanged() {
      if (requested.current && workers.controller === requested.current) {
        requested.current = null;
        window.location.reload();
      }
    }
    workers.addEventListener("controllerchange", controllerChanged, options);
    void workers
      .register("/sw.js")
      .then((registration) => {
        if (listeners.signal.aborted) return;
        const watch = () => {
          const worker = registration.installing ?? registration.waiting;
          if (!worker) return;
          const changed = () => {
            if (worker.state === "installed" && registration.active) setWaiting(worker);
            if (worker.state === "redundant" || worker.state === "activating") {
              setWaiting((previous) => (previous === worker ? null : previous));
            }
          };
          worker.addEventListener("statechange", changed, options);
          changed();
        };
        registration.addEventListener("updatefound", watch, options);
        watch();
        const check = () => {
          if (document.visibilityState === "visible")
            void registration.update().catch(console.error);
        };
        document.addEventListener("visibilitychange", check, options);
      })
      .catch(console.error);
    return () => listeners.abort();
  }, []);

  useEffect(() => {
    if (waiting) dialog.current?.showModal();
    else dialog.current?.close();
  }, [waiting]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="update-title"
      onCancel={() => setWaiting(null)}
      className="m-auto max-w-sm rounded-lg bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/50"
    >
      <h2 id="update-title" className="mb-2 text-lg font-bold">
        新しいバージョンがあります
      </h2>
      <p>更新すると、この画面を再読み込みします。</p>
      <div className="mt-4 flex justify-end gap-3">
        <button type="button" className="rounded border px-3 py-2" onClick={() => setWaiting(null)}>
          後で
        </button>
        <button
          type="button"
          className="rounded bg-blue-700 px-3 py-2 text-white"
          onClick={() => {
            if (waiting?.state === "installed") {
              requested.current = waiting;
              waiting.postMessage("SKIP_WAITING");
            }
          }}
        >
          更新する
        </button>
      </div>
    </dialog>
  );
}
