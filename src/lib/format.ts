import type { CourseOffering, CourseSection, DayCode, Meeting } from "../types/course";
import { DAY_OPTIONS } from "../types/course";
import { activeAliases } from "./crosslist";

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

export function offeringCode(offering: CourseOffering): string {
  const aliases = activeAliases(offering);
  const codes = aliases.map((alias) => `${alias.subject} ${alias.number}`);
  const section = aliases[0]?.section ?? offering.representative.section;
  return `${codes.join(" / ")}-${section}`;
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

export function enrollmentTone(enrollment: string, consent: string): "open" | "closed" | "consent" | "neutral" {
  if (enrollment === "Closed" || enrollment === "Cancelled") {
    return "closed";
  }
  if (consent === "Inst" || consent === "Dept") {
    return "consent";
  }
  if (enrollment === "Open") {
    return "open";
  }
  return "neutral";
}
