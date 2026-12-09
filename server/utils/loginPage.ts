// Render the login form before the dashboard starts or a session exists.
export function loginPage(invalid = false) {
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="manifest" href="/manifest.json"><link rel="apple-touch-icon" href="/logo192.png">
<title>ログイン | Theia</title><style>
:root {
  color-scheme:light;
  --canvas:#f6f8fc;
  --surface:white;
  --ink:#15263b;
  --secondary:#485d76;
  --line:#c6d3e1;
  --error:#a33020
}
@media(prefers-color-scheme:dark) {
  :root {
    color-scheme:dark;
    --canvas:#101114;
    --surface:#191b20;
    --ink:#f2f4f7;
    --secondary:#c1c7cf;
    --line:#515860;
    --error:#ffb5ab
  }
}
* {
  box-sizing:border-box
}
body {
  margin:0;
  background:var(--canvas);
  color:var(--ink);
  font:16px Inter,system-ui,sans-serif
}
main {
  min-height:100svh;
  padding:20px;
  display:grid;
  grid-template-columns:48% 1fr
}
section {
  width:min(344px,90%);
  margin:32px auto
}
small,label {
  color:var(--secondary)
}
small {
  font-size:13px
}
header strong,h1 {
  display:block;
  font-size:30px;
  font-weight:600;
  margin:0
}
form {
  display:grid;
  gap:16px;
  margin-top:80px
}
h1 {
  margin-bottom:14px
}
label {
  display:grid;
  gap:8px;
  font-size:14px
}
input,button {
  width:100%;
  height:48px;
  border-radius:9px;
  font:inherit
}
input {
  padding:0 12px;
  background:var(--surface);
  color:var(--ink);
  border:1px solid var(--line)
}
button {
  margin-top:4px;
  background:#0072ce;
  border:0;
  color:white;
  font-weight:600;
  cursor:pointer
}
:focus-visible {
  outline:3px solid #369eef;
  outline-offset:3px
}
[role=alert] {
  margin:0;
  color:var(--error)
}
aside {
  position:relative;
  overflow:hidden;
  border-radius:18px;
  padding:40px;
  color:white;
  background:linear-gradient(160deg,#04388f,#008afc)
}
aside strong {
  font-size:32px
}
aside p {
  font-size:20px;
  margin:6px 0 20px
}
aside img {
  position:absolute;
  left:max(29%,205px);
  top:19%;
  width:125%;
  border-radius:14px;
  transform:rotate(13deg)
}
@media(max-width:720px) {
  main {
    display:flex;
    flex-direction:column
  }
  section {
    width:100%;
    margin:10px 0 32px;
    padding:0 8px
  }
  form {
    margin-top:50px
  }
  aside {
    min-height:170px;
    padding:16px
  }
  aside strong {
    font-size:21px
  }
  aside p {
    font-size:13px
  }
  aside img {
    left:max(45%,149px);
    top:48px;
    width:87%;
    transform:rotate(10deg);
    border-radius:7px
  }
}
</style></head><body><main><section><header><small>TrainLCD</small><strong>Theia</strong></header>
<form action="/login" method="post"><h1>ログイン</h1>
<label>ユーザー名<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
<label>パスワード<input type="password" name="password" autocomplete="current-password" required></label>
${invalid ? '<p role="alert">ユーザー名またはパスワードが違います。</p>' : ""}
<button type="submit">ログイン</button></form></section>
<aside><strong>Theia</strong><p>端末の観測と診断</p><picture><source media="(prefers-color-scheme: dark)" srcset="/login-map-dark.png"><img src="/login-map-light.png" alt=""></picture></aside></main></body></html>`;
}
