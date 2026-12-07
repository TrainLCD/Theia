export interface SettingObservation {
  id: string;
  timestamp: number;
  properties: {
    reason?: string;
    sequence?: number;
    imuEnabled?: boolean;
    magneticPreference?: boolean;
    magneticEnabled?: boolean;
  } | null;
}

export interface ArrivalDecision {
  eventId: string;
  stopId: string;
  occurredAt: string;
  recordedAt: string;
  outcome: string;
  holdReason?: string | null;
  originStationId: number | null;
  targetStationId: number | null;
  etaSeconds: number | null;
  elapsedSeconds: number | null;
  fixSpeedMps?: number | null;
  fixAgeMs: number | null;
  fixAccuracyMeters: number | null;
  platform: string | null;
  channel: string | null;
  appVersion: string | null;
  evidence?: {
    sensorMs: number;
    phase: string;
    magneticGuidance: boolean;
    barometer?: {
      status: string;
      sampleSensorMs: number | null;
      pressureHpa: number | null;
      rangeHpa: number | null;
    } | null;
    observation: {
      baseline: string;
      magnetic: string;
      guardedRestart: string;
      stopProbability: number | null;
      magneticObserved: boolean;
      magneticSd: number | null;
      vetoEvidence: boolean | null;
      guardedMagneticVeto: boolean | null;
    } | null;
  } | null;
}

export interface PressureObservation {
  timestamp: number;
  properties: {
    pressureHpa?: number | null;
    rangeHpa?: number | null;
    sampleSensorMs?: number | null;
  } | null;
}

export interface RideHistory {
  pressure: PressureObservation[] | null;
  settings: SettingObservation[] | null;
  decisions: ArrivalDecision[] | null;
}
