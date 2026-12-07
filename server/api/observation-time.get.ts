import { defineHandler } from "nitro";

export default defineHandler(() =>
  Response.json(Date.now(), { headers: { "Cache-Control": "no-store" } }),
);
