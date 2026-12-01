export const stopComparisonFields = [
  "rides",
  "totalSegments",
  "disagreementSegments",
  "magneticMissingSegments",
  "magneticFallbackSegments",
  "labeledSegments",
  "resolvedFalseStops",
  "introducedFalseStops",
  "targetArrivals",
  "detectedWithMagnetic",
  "detectedWithoutMagnetic",
] as const;

export type StopComparisonSummary = Record<(typeof stopComparisonFields)[number], number>;
export type StopComparisonResult = { summary: StopComparisonSummary } | { error: string };
