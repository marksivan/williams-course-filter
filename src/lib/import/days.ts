import type { DayCode } from "../../types/course";
import { DAY_FROM_TOKEN } from "./types";

const ORDER: DayCode[] = ["M", "T", "W", "R", "F"];

export function parseDayTokens(value: string): DayCode[] {
  const compact = value.trim();
  if (!compact) {
    return [];
  }

  if (/^[MTWRF]+$/i.test(compact) && !compact.includes(" ")) {
    const days = new Set<DayCode>();
    for (const char of compact.toUpperCase()) {
      if (char === "M" || char === "T" || char === "W" || char === "R" || char === "F") {
        days.add(char);
      }
    }
    return ORDER.filter((day) => days.has(day));
  }

  const days = new Set<DayCode>();
  for (const token of compact.split(/[^A-Za-z]+/).filter(Boolean)) {
    const mapped = DAY_FROM_TOKEN[token.toLowerCase()];
    if (mapped) {
      days.add(mapped);
    }
  }
  return ORDER.filter((day) => days.has(day));
}

export function weekdayFromDate(date: Date): DayCode | null {
  const day = date.getDay();
  if (day === 1) return "M";
  if (day === 2) return "T";
  if (day === 3) return "W";
  if (day === 4) return "R";
  if (day === 5) return "F";
  return null;
}
