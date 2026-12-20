import type { MatchResult } from "../types/course";

export interface MatchGroups {
  confirmed: MatchResult[];
  potential: MatchResult[];
}

export function splitMatchGroups(results: MatchResult[], hasAvailability: boolean): MatchGroups {
  if (!hasAvailability) {
    return { confirmed: results, potential: [] };
  }
  return {
    confirmed: results.filter((result) => result.status !== "potential"),
    potential: results.filter((result) => result.status === "potential"),
  };
}
