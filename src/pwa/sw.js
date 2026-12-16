// Handle only dashboard launches. Auth, API calls and assets use the browser's normal fetch.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.mode !== "navigate" ||
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname !== "/"
  )
    return;

  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>THEIA | オフライン</title><main><h1>THEIA に接続できません</h1><p>通信環境を確認してから再試行してください。</p><a href="">再試行</a></main></html>',
          {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
          },
        ),
    ),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
