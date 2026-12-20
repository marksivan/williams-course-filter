import type { CourseSection, DayCode, Meeting } from "../types/course";
import { DAY_OPTIONS } from "../types/course";

const DAY_LABELS = Object.fromEntries(DAY_OPTIONS.map((day) => [day.code, day.short])) as Record<
  DayCode,
  string
>;

export function formatMeeting(meeting: Meeting): string {
  if (meeting.tba) {
    return meeting.classroom ? `TBA · ${meeting.classroom}` : "TBA";
  }
  if (meeting.raw.toLowerCase() === "cancelled") {
    return "Cancelled";
  }
  if (meeting.kind === "organizational") {
    return `${meeting.dayCodes} ${meeting.startLabel}–${meeting.endLabel} (organizational)`;
  }
  const days = meeting.days.map((day) => DAY_LABELS[day]).join("/");
  const time =
    meeting.startLabel && meeting.endLabel ? `${meeting.startLabel}–${meeting.endLabel}` : meeting.raw;
  return meeting.classroom ? `${days} ${time} · ${meeting.classroom}` : `${days} ${time}`;
}

export function courseCode(course: CourseSection): string {
  return `${course.subject} ${course.number}-${course.section}`;
}

export function consentLabel(consent: string): string {
  if (consent === "Inst") return "Instructor consent";
  if (consent === "Dept") return "Department consent";
  if (consent === "None") return "No consent required";
  return consent;
}
