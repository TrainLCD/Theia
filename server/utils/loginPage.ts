// This standalone page can render before the dashboard and its data requests start.
export function loginPage(invalid = false) {
  const routes = ["#69baa7", "#6794ad", "#adc49c"]
    .map((color, i) => {
      const start = 40 + i * 40;
      const y = 8 + i * 26;
      const stops = [0, 1, 2, 3]
        .map((n) => `<circle cx="${start + 16 + n * 84}" cy="${y}" r="5" />`)
        .join("");
      return `<g stroke="${color}" stroke-width="2" fill="#15323a"><path d="M${start} ${y}h500" />${stops}</g>`;
    })
    .join("");
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="manifest" href="/manifest.json"><link rel="apple-touch-icon" href="/logo192.png">
<title>ログイン | Theia</title><style>
*{box-sizing:border-box}body{margin:0;background:#0b191d;color:#e6edf7;font:16px system-ui,sans-serif;color-scheme:dark}
main{min-height:100vh;min-height:100svh;display:grid;grid-template-columns:45% 1fr}
.brand{background:#15323a;position:relative;overflow:hidden;padding:clamp(32px,5vw,80px) 7%}
.brand small{color:#afd6d0;font-size:14px;font-weight:700}.brand strong{display:block;font-size:clamp(52px,6vw,84px);line-height:1.2}
svg{position:absolute;top:53%;left:0;width:100%;height:68px}
section{display:grid;place-items:center;padding:32px}form{width:min(100%,326px);display:grid;gap:16px}
h1{font-size:27px;margin:0}label{display:grid;gap:6px;font-size:14px;font-weight:700}
input,button{width:100%;height:48px;border-radius:7px;font:inherit;font-size:16px}
input{background:#12212a;color:#fff;border:1px solid #526777;padding:0 12px}
button{background:#8ce4c0;border:0;color:#112329;font-weight:700;cursor:pointer}
:focus-visible{outline:3px solid #a1f4da;outline-offset:3px}p{margin:0;color:#ffb6ac;font-size:14px}
@media(max-width:650px){main{grid-template-columns:1fr;grid-template-rows:auto 1fr}.brand{height:clamp(150px,30svh,215px);padding:16px 30px}.brand strong{font-size:38px}section{align-items:start;padding:clamp(32px,8svh,58px) 24px}.brand svg{top:47%}}
</style></head><body><main><header class="brand"><small>TrainLCD</small><strong>Theia</strong>
<svg aria-hidden="true" viewBox="0 0 450 68" preserveAspectRatio="xMinYMid slice">${routes}</svg></header>
<section><form action="/login" method="post"><h1>ログイン</h1>
<label>ユーザー名<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
<label>パスワード<input type="password" name="password" autocomplete="current-password" required></label>
${invalid ? '<p role="alert">ユーザー名またはパスワードが違います。</p>' : ""}
<button type="submit">ログイン</button></form></section></main></body></html>`;
}
