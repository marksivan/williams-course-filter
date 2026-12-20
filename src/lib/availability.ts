import type { AvailabilityRange, DayCode, Meeting } from "../types/course";

export interface DayWindow {
  startMinutes: number;
  endMinutes: number;
}

export function mergeAvailability(
  ranges: AvailabilityRange[],
): Record<DayCode, DayWindow[]> {
  const byDay: Record<DayCode, DayWindow[]> = {
    M: [],
    T: [],
    W: [],
    R: [],
    F: [],
  };

  for (const range of ranges) {
    if (range.endMinutes <= range.startMinutes) {
      continue;
    }
    for (const day of range.days) {
      byDay[day].push({
        startMinutes: range.startMinutes,
        endMinutes: range.endMinutes,
      });
    }
  }

  for (const day of Object.keys(byDay) as DayCode[]) {
    const windows = byDay[day].sort((a, b) => a.startMinutes - b.startMinutes);
    const merged: DayWindow[] = [];
    for (const window of windows) {
      const last = merged[merged.length - 1];
      if (!last || window.startMinutes > last.endMinutes) {
        merged.push({ ...window });
      } else {
        last.endMinutes = Math.max(last.endMinutes, window.endMinutes);
      }
    }
    byDay[day] = merged;
  }

  return byDay;
}

export function meetingFitsAvailability(
  meeting: Meeting,
  availability: Record<DayCode, DayWindow[]>,
): boolean {
  if (meeting.kind === "organizational") {
    return true;
  }
  if (meeting.tba || meeting.startMinutes === null || meeting.endMinutes === null) {
    return false;
  }
  if (meeting.days.length === 0) {
    return false;
  }

  return meeting.days.every((day) =>
    availability[day].some(
      (window) =>
        meeting.startMinutes! >= window.startMinutes &&
        meeting.endMinutes! <= window.endMinutes,
    ),
  );
}

export function requiredMeetings(meetings: Meeting[]): Meeting[] {
  return meetings.filter((meeting) => meeting.kind !== "organizational");
}
