import { defineHandler } from "nitro";
import { THQ_GRAPHQL_URL, THQ_OBSERVER_TOKEN } from "../utils/thqAuth";

export default defineHandler(async (event) => {
  const session = event.url.searchParams.get("sessionId");
  if (!session || !THQ_OBSERVER_TOKEN) return new Response(null, { status: 400 });
  const headers: Record<string, string> = {
    Authorization: `Bearer ${THQ_OBSERVER_TOKEN}`,
    "Content-Type": "application/json",
  };
  let query = `query($session:String!) {
    rideLabels(sessionId:$session,includeDisabled:true) {
      labelId visitId stationId stationName timestamp kind cancelled excluded visitRevision
    }
  }`;
  const variables: Record<string, unknown> = { session };
  if (event.req.method === "POST") {
    const writer = process.env.THQ_EVENTS_AUTH_TOKEN;
    if (!writer) return new Response(null, { status: 503 });
    const site = event.req.headers.get("sec-fetch-site");
    if (
      (site ? site !== "same-origin" : event.req.headers.get("origin") !== event.url.origin) ||
      event.req.headers.get("content-type") !== "application/json"
    )
      return new Response(null, { status: 403 });
    const body = await event.req.json();
    if (!body || typeof body !== "object") return new Response(null, { status: 400 });
    const { target, disabled, revision } = body as Record<string, unknown>;
    if (
      typeof target !== "string" ||
      !target.startsWith("visit/") ||
      typeof disabled !== "boolean" ||
      !Number.isInteger(revision)
    )
      return new Response(null, { status: 400 });
    headers["X-THQ-Events-Token"] = writer;
    Object.assign(variables, { target, disabled, revision });
    query = `mutation($session:String!,$target:String!,$disabled:Boolean!,$revision:Int!) {
      editRideLabel(sessionId:$session,target:$target,disabled:$disabled,expectedRevision:$revision)
    }`;
  } else if (event.req.method !== "GET") return new Response(null, { status: 405 });
  const upstream = await fetch(THQ_GRAPHQL_URL, {
    method: "POST",
    redirect: "error",
    headers,
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15000),
  });
  if (!upstream.ok) return new Response(null, { status: 502 });
  const { data, errors } = await upstream.json();
  if (errors?.length) return new Response(null, { status: 409 });
  if (event.req.method === "GET") {
    if (!Array.isArray(data?.rideLabels)) return new Response(null, { status: 502 });
    return { rideLabels: data.rideLabels, canEdit: Boolean(process.env.THQ_EVENTS_AUTH_TOKEN) };
  }
  if (data?.editRideLabel !== true) return new Response(null, { status: 502 });
  return data;
});
