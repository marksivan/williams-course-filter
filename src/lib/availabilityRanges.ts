import type { AvailabilityRange, DayCode } from "../types/course";
import { mergeAvailability } from "./availability";

const DAY_ORDER: DayCode[] = ["M", "T", "W", "R", "F"];

export function consolidateAvailability(ranges: AvailabilityRange[]): AvailabilityRange[] {
  const merged = mergeAvailability(ranges);
  const groups = new Map<string, AvailabilityRange>();

  for (const day of DAY_ORDER) {
    for (const window of merged[day]) {
      const key = `${window.startMinutes}-${window.endMinutes}`;
      const existing = groups.get(key);
      if (existing) {
        existing.days.push(day);
        continue;
      }
      groups.set(key, {
        id: `range-${key}`,
        days: [day],
        startMinutes: window.startMinutes,
        endMinutes: window.endMinutes,
      });
    }
  }

  return [...groups.values()].sort(
    (left, right) =>
      left.startMinutes - right.startMinutes ||
      left.endMinutes - right.endMinutes ||
      left.days.join("").localeCompare(right.days.join("")),
  );
}

export function availabilityCovers(
  ranges: AvailabilityRange[],
  days: DayCode[],
  startMinutes: number,
  endMinutes: number,
): boolean {
  const merged = mergeAvailability(ranges);
  return days.every((day) =>
    merged[day].some(
      (window) => startMinutes >= window.startMinutes && endMinutes <= window.endMinutes,
    ),
  );
}
