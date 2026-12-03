import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { mockEvent } from "nitro/h3";
import middleware from "./auth";

function request(path: string, init?: RequestInit) {
  const event = mockEvent(path, init);
  return { event, result: middleware(event, () => undefined) };
}

function login(password = "secret") {
  return request("/login", {
    method: "POST",
    body: new URLSearchParams({ username: "admin", password }),
  });
}

beforeEach(() => {
  vi.stubEnv("AUTH_BYPASS", "");
  vi.stubEnv("AUTH_USERNAME", "admin");
  vi.stubEnv("AUTH_PASSWORD", "secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("dashboard login", () => {
  it("preserves explicit bypass and fails closed without credentials", async () => {
    vi.stubEnv("AUTH_PASSWORD", "");
    await expect(request("/").result).rejects.toMatchObject({ status: 503 });
    vi.stubEnv("AUTH_BYPASS", "true");
    await expect(request("/").result).resolves.toBeUndefined();
  });
  it("redirects the dashboard to the form and rejects Basic or forged API credentials", async () => {
    await expect(request("/").result).resolves.toMatchObject({ status: 303 });
    await expect(request("/login").result).resolves.toMatchObject({ status: 200 });
    await expect(
      request("/api/thq-events", {
        headers: {
          authorization: "Basic " + btoa("admin:secret"),
          cookie: "theia_session=unknown",
        },
      }).result,
    ).rejects.toMatchObject({ status: 401 });
  });
  it("rejects invalid credentials and cross-site submissions", async () => {
    await expect(login("wrong").result).resolves.toMatchObject({ status: 401 });
    await expect(
      request("/login", { method: "POST", headers: { origin: "https://elsewhere.example" } })
        .result,
    ).rejects.toMatchObject({ status: 403 });
  });
  it("authorizes requests until logout or expiration", async () => {
    for (const expire of [false, true]) {
      const signedIn = login();
      await expect(signedIn.result).resolves.toMatchObject({ status: 303 });
      const response = await signedIn.result;
      if (!(response instanceof Response)) throw new Error("Expected login response");
      const cookie = response.headers.getSetCookie()[0].split(";")[0];
      const headers = { cookie };
      await expect(request("/api/thq-events", { headers }).result).resolves.toBeUndefined();
      if (expire) vi.setSystemTime(Date.now() + 13 * 60 * 60 * 1000);
      else
        await expect(request("/logout", { method: "POST", headers }).result).resolves.toMatchObject(
          { status: 303 },
        );
      await expect(request("/api/thq-events", { headers }).result).rejects.toMatchObject({
        status: 401,
      });
    }
  });
});
