import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { defineMiddleware } from "nitro";
import { deleteCookie, getCookie, HTTPError, setCookie } from "nitro/h3";
import { loginPage } from "../utils/loginPage";

const cookieName = "theia_session";
const lifetime = 12 * 60 * 60;
const sessions = new Map<string, number>();
const cookieOptions = {
  path: "/",
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
};

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function redirect(location: string, headers = new Headers()) {
  headers.set("Location", location);
  headers.set("Cache-Control", "private, no-store");
  return new Response(null, { status: 303, headers });
}

function form(invalid = false) {
  return new Response(loginPage(invalid), {
    status: invalid ? 401 : 200,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy":
        "default-src 'none'; manifest-src 'self'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}

export default defineMiddleware(async (event) => {
  const { pathname } = event.url;
  if (process.env.AUTH_BYPASS === "true") {
    if (pathname === "/login" || pathname === "/logout") return redirect("/");
    return;
  }

  event.res.headers.set("Cache-Control", "private, no-store");
  const username = process.env.AUTH_USERNAME;
  const password = process.env.AUTH_PASSWORD;
  if (!username || !password)
    throw new HTTPError({ status: 503, message: "Authentication is not configured." });

  const token = getCookie(event, cookieName) ?? "";
  const active = (sessions.get(token) ?? 0) > Date.now();
  const method = event.req.method;
  if (pathname === "/login" || pathname === "/logout") {
    if (method === "GET" && pathname === "/login") return active ? redirect("/") : form();
    if (method !== "POST") throw new HTTPError({ status: 405 });
    const site = event.req.headers.get("sec-fetch-site");
    const origin = event.req.headers.get("origin");
    if (site ? site !== "same-origin" : origin && origin !== event.url.origin)
      throw new HTTPError({ status: 403 });

    if (pathname === "/logout") {
      sessions.delete(token);
      deleteCookie(event, cookieName, cookieOptions);
      return redirect("/login", event.res.headers);
    }
    if (
      event.req.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded"
    )
      throw new HTTPError({ status: 415 });
    const fields = new URLSearchParams(await event.req.text());
    const userMatches = timingSafeEqual(digest(fields.get("username") ?? ""), digest(username));
    const passwordMatches = timingSafeEqual(digest(fields.get("password") ?? ""), digest(password));
    if (!userMatches || !passwordMatches) return form(true);

    for (const [key, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(key);
    sessions.delete(token);
    const next = randomBytes(32).toString("base64url");
    sessions.set(next, Date.now() + lifetime * 1000);
    setCookie(event, cookieName, next, { ...cookieOptions, maxAge: lifetime });
    return redirect("/", event.res.headers);
  }
  if (active) return;
  if (
    method === "GET" &&
    (pathname === "/login-map-light.png" || pathname === "/login-map-dark.png")
  )
    return;
  if (pathname === "/" && (method === "GET" || method === "HEAD")) return redirect("/login");
  throw new HTTPError({ status: 401 });
});
