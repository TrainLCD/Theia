import { createContext, useEffect, useState } from "react";
import type { ObservationRange } from "./observationRange";

export const RangeReadyContext = createContext(true);

// Coalesce intermediate slider positions before starting an upstream query.
export function useSettledRange(range: ObservationRange | null) {
  const [settled, setSettled] = useState(range);
  useEffect(() => {
    if (!range) {
      setSettled(null);
      return;
    }
    const timer = setTimeout(() => setSettled(range), 140);
    return () => clearTimeout(timer);
  }, [range]);
  return range === null || settled === range;
}
