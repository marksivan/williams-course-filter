import type { AvailabilityRange, DayCode, Meeting } from "../types/course";
import { parseTimeInput } from "./time";

export interface DayWindow {
  startMinutes: number;
  endMinutes: number;
}

export function validateAvailabilityDraft(
  days: DayCode[],
  start: string,
  end: string,
): string | null {
  if (days.length === 0) {
    return "Select at least one day.";
  }
  const startMinutes = parseTimeInput(start);
  const endMinutes = parseTimeInput(end);
  if (startMinutes === null || endMinutes === null) {
    return "Enter a valid start and end time.";
  }
  if (startMinutes >= endMinutes) {
    return "Start time must be earlier than end time.";
  }
  return null;
}

export function mergeAvailability(ranges: AvailabilityRange[]): Record<DayCode, DayWindow[]> {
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
    byDay[day] = mergeWindows(byDay[day]);
  }

  return byDay;
}

export function mergeWindows(windows: DayWindow[]): DayWindow[] {
  const sorted = [...windows].sort((a, b) => a.startMinutes - b.startMinutes);
  const merged: DayWindow[] = [];
  for (const window of sorted) {
    const last = merged[merged.length - 1];
    if (!last || window.startMinutes > last.endMinutes) {
      merged.push({ ...window });
    } else {
      last.endMinutes = Math.max(last.endMinutes, window.endMinutes);
    }
  }
  return merged;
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
        meeting.startMinutes! >= window.startMinutes && meeting.endMinutes! <= window.endMinutes,
    ),
  );
}

export function requiredMeetings(meetings: Meeting[]): Meeting[] {
  return meetings.filter((meeting) => meeting.kind !== "organizational");
}

export function meetingsHaveUnknownTime(meetings: Meeting[]): boolean {
  const required = requiredMeetings(meetings);
  return (
    required.length === 0 ||
    required.some(
      (meeting) =>
        meeting.tba ||
        meeting.startMinutes === null ||
        meeting.endMinutes === null ||
        meeting.days.length === 0,
    )
  );
}

export function meetingsOverlap(left: Meeting, right: Meeting): boolean {
  if (
    left.tba ||
    right.tba ||
    left.startMinutes === null ||
    left.endMinutes === null ||
    right.startMinutes === null ||
    right.endMinutes === null
  ) {
    return false;
  }
  const sharedDay = left.days.some((day) => right.days.includes(day));
  if (!sharedDay) {
    return false;
  }
  return left.startMinutes < right.endMinutes && right.startMinutes < left.endMinutes;
}

export function sectionsOverlap(left: Meeting[], right: Meeting[]): boolean {
  return requiredMeetings(left).some((meeting) =>
    requiredMeetings(right).some((other) => meetingsOverlap(meeting, other)),
  );
}
