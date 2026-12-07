import { parseRange, rangeParams } from "../../src/observationRange";
import { defineHandler } from "nitro";
import type {
  ArrivalDecision,
  RideHistory,
  PressureObservation,
  SettingObservation,
} from "../../src/rideHistory";
import { THQ_GRAPHQL_URL, THQ_OBSERVER_TOKEN } from "../utils/thqAuth";

const interactionQuery = (
  eventName: "imu_settings_observed" | "barometer_observed",
) => `query RideObservations($id: String!, $from: DateTime, $to: DateTime) {
  rows: interactionEvents(sessionId: $id, from: $from, to: $to, eventName: "${eventName}", limit: 100) {
    id timestamp properties
  }
}`;
const base = `eventId stopId occurredAt recordedAt outcome originStationId targetStationId
  etaSeconds elapsedSeconds fixAgeMs fixAccuracyMeters platform channel appVersion`;
const pressure = "barometer { status sampleSensorMs pressureHpa rangeHpa }";
function decisionsQuery(diagnostics: boolean, barometer: boolean) {
  const evidence = `holdReason fixSpeedMps evidence { phase sensorMs magneticGuidance
    ${barometer ? pressure : ""} observation { baseline magnetic guardedRestart stopProbability
    magneticObserved magneticSd vetoEvidence guardedMagneticVeto } }`;
  return `query RideDecisions($id: String!, $from: DateTime, $to: DateTime) { rows: imuArrivalDecisions(sessionId: $id, from: $from, to: $to, limit: 100) {
    ${base} ${diagnostics ? evidence : ""} } }`;
}

async function read<T>(
  query: string,
  id: string,
  signal: AbortSignal,
  bounds: Record<string, string>,
) {
  const response = await fetch(THQ_GRAPHQL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${THQ_OBSERVER_TOKEN}` },
    body: JSON.stringify({ query, variables: { id, ...bounds } }),
    signal,
  });
  if (!response.ok && response.status !== 400) throw new Error("THQ unavailable");
  const body = (await response.json()) as {
    errors?: { message: string }[];
    data?: { rows: T[] };
  };
  if (body.errors?.length) {
    if (
      body.errors.every((e) =>
        /(?:Unknown field|Cannot query field) "(barometer|holdReason|fixSpeedMps|evidence)"/i.test(
          e.message,
        ),
      )
    )
      return undefined;
    throw new Error("THQ query failed");
  }
  if (!response.ok || !Array.isArray(body.data?.rows)) throw new Error("Invalid response");
  return body.data.rows;
}

export default defineHandler(async (event): Promise<RideHistory> => {
  const id = event.url.searchParams.get("sessionId")?.trim();
  if (!id || !THQ_OBSERVER_TOKEN) return { settings: null, decisions: null, pressure: null };
  const range = parseRange(event.url.searchParams);
  const bounds = range ? rangeParams(range) : {};
  const signal = AbortSignal.timeout(15_000);
  async function decisions(session: string) {
    for (const [diagnostics, barometer] of [
      [true, true],
      [true, false],
      [false, false],
    ] as const) {
      const rows = await read<ArrivalDecision>(
        decisionsQuery(diagnostics, barometer),
        session,
        signal,
        bounds,
      );
      if (rows) return rows;
    }
    return null;
  }
  const [settings, pressureRows, rows] = await Promise.all([
    read<SettingObservation>(interactionQuery("imu_settings_observed"), id, signal, bounds).catch(
      () => null,
    ),
    read<PressureObservation>(interactionQuery("barometer_observed"), id, signal, bounds).catch(
      () => null,
    ),
    decisions(id).catch(() => null),
  ]);
  return {
    settings:
      settings?.sort(
        (a, b) =>
          b.timestamp - a.timestamp ||
          (b.properties?.sequence ?? -1) - (a.properties?.sequence ?? -1),
      ) ?? null,
    decisions: rows,
    pressure: pressureRows ?? null,
  };
});
