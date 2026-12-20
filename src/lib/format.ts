import type { CourseOffering, CourseSection, DayCode, Meeting } from "../types/course";
import { DAY_OPTIONS } from "../types/course";
import { activeAliases } from "./crosslist";
import { formatMinutes } from "./time";
import { formatClock as formatClockValue, type TimeFormat } from "./timeFormat";

const DAY_LABELS = Object.fromEntries(DAY_OPTIONS.map((day) => [day.code, day.short])) as Record<
  DayCode,
  string
>;

const COURSE_TYPE_LABELS: Record<string, string> = {
  CON: "Conference",
  HON: "Honors",
  IND: "Independent study",
  INT: "Internship",
  LAB: "Laboratory",
  LEC: "Lecture",
  LSN: "Lesson",
  RSC: "Research",
  SEM: "Seminar",
  STU: "Studio",
  TUT: "Tutorial",
  TVL: "Travel",
};

export function formatClock(minutes: number, format: TimeFormat = "12h"): string {
  return formatClockValue(minutes, format);
}

export function formatMeetingDays(meeting: Meeting): string {
  if (meeting.days.length === 0) {
    return meeting.dayCodes || "Days TBA";
  }
  return meeting.days.map((day) => DAY_LABELS[day]).join(", ");
}

export function formatMeetingTime(meeting: Meeting, format: TimeFormat = "12h"): string {
  if (meeting.tba) {
    return "Time TBA";
  }
  if (meeting.raw.toLowerCase() === "cancelled") {
    return "Cancelled";
  }
  if (meeting.startMinutes !== null && meeting.endMinutes !== null) {
    return `${formatClock(meeting.startMinutes, format)}–${formatClock(meeting.endMinutes, format)}`;
  }
  if (meeting.startLabel && meeting.endLabel) {
    return `${meeting.startLabel}–${meeting.endLabel}`;
  }
  return meeting.raw || "Time TBA";
}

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

export function offeringCode(offering: CourseOffering): string {
  const aliases = activeAliases(offering);
  const codes = aliases.map((alias) => `${alias.subject} ${alias.number}`);
  const section = aliases[0]?.section ?? offering.representative.section;
  return `${codes.join(" / ")}-${section}`;
}

export function offeringIdentifier(offering: CourseOffering): string {
  const aliases = activeAliases(offering);
  const codes = aliases.map((alias) => `${alias.subject} ${alias.number}`);
  const section = aliases[0]?.section ?? offering.representative.section;
  return `${codes.join(" / ")} · Section ${section}`;
}

export function courseTypeLabel(sectionType: string): string {
  return COURSE_TYPE_LABELS[sectionType] ?? sectionType;
}

export function consentLabel(consent: string): string {
  if (consent === "Inst") return "Instructor consent";
  if (consent === "Dept") return "Department consent";
  if (consent === "None") return "No consent required";
  if (!consent || consent === "null") return "Consent TBA";
  return consent;
}

export function statusLabel(status: "confirmed" | "potential" | "available"): string {
  if (status === "confirmed") return "Fits your times";
  if (status === "potential") return "Potential match";
  return "Available offering";
}

export function enrollmentTone(enrollment: string): "open" | "closed" | "neutral" {
  if (enrollment === "Closed" || enrollment === "Cancelled") {
    return "closed";
  }
  if (enrollment === "Open") {
    return "open";
  }
  return "neutral";
}

export function consentTone(consent: string): "consent" | "neutral" | null {
  if (!consent || consent === "None" || consent === "null") {
    return null;
  }
  if (consent === "Inst" || consent === "Dept") {
    return "consent";
  }
  return "neutral";
}

export function formatHourLabel(minutes: number, format: TimeFormat = "12h"): string {
  if (format === "24h") {
    return formatClock(minutes, format);
  }
  return formatClock(minutes, format).replace(":00 ", " ");
}

export { formatMinutes };
