import type { AvailabilityRange, DayCode, ScheduleCommitment } from "../../types/course";
import { DAY_OPTIONS } from "../../types/course";
import { mergeWindows, type DayWindow } from "../availability";
import type { DailyHours } from "./types";

export function commitmentsToBusyWindows(
  commitments: ScheduleCommitment[],
): Record<DayCode, DayWindow[]> {
  const busy: Record<DayCode, DayWindow[]> = { M: [], T: [], W: [], R: [], F: [] };
  for (const commitment of commitments) {
    if (commitment.endMinutes <= commitment.startMinutes) {
      continue;
    }
    for (const day of commitment.days) {
      busy[day].push({
        startMinutes: commitment.startMinutes,
        endMinutes: commitment.endMinutes,
      });
    }
  }
  for (const day of DAY_OPTIONS) {
    busy[day.code] = mergeWindows(busy[day.code]);
  }
  return busy;
}

export function freeWindowsForDay(busy: DayWindow[], hours: DailyHours): DayWindow[] {
  if (hours.endMinutes <= hours.startMinutes) {
    return [];
  }
  const clipped = mergeWindows(
    busy
      .map((window) => ({
        startMinutes: Math.max(window.startMinutes, hours.startMinutes),
        endMinutes: Math.min(window.endMinutes, hours.endMinutes),
      }))
      .filter((window) => window.endMinutes > window.startMinutes),
  );

  const free: DayWindow[] = [];
  let cursor = hours.startMinutes;
  for (const window of clipped) {
    if (window.startMinutes > cursor) {
      free.push({ startMinutes: cursor, endMinutes: window.startMinutes });
    }
    cursor = Math.max(cursor, window.endMinutes);
  }
  if (cursor < hours.endMinutes) {
    free.push({ startMinutes: cursor, endMinutes: hours.endMinutes });
  }
  return free;
}

export function freeTimeFromCommitments(
  commitments: ScheduleCommitment[],
  hours: DailyHours,
): AvailabilityRange[] {
  const busy = commitmentsToBusyWindows(commitments);
  const ranges: AvailabilityRange[] = [];
  for (const day of DAY_OPTIONS) {
    for (const window of freeWindowsForDay(busy[day.code], hours)) {
      ranges.push({
        id: `free-${day.code}-${window.startMinutes}-${window.endMinutes}`,
        days: [day.code],
        startMinutes: window.startMinutes,
        endMinutes: window.endMinutes,
      });
    }
  }
  return ranges;
}
