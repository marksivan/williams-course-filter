import type { AvailabilityRange, CourseSection, Meeting } from "../../src/types/course";

export function meeting(partial: Partial<Meeting> & Pick<Meeting, "days" | "startMinutes" | "endMinutes">): Meeting {
  return {
    dayCodes: partial.days.join(""),
    startLabel: null,
    endLabel: null,
    classroom: null,
    kind: "class",
    tba: false,
    raw: "",
    ...partial,
  };
}

export function course(partial: Partial<CourseSection> & Pick<CourseSection, "id" | "subject" | "number">): CourseSection {
  return {
    academicYear: "2026-27",
    semester: "fall",
    strm: "1271",
    section: "01",
    sectionType: "LEC",
    title: "Sample Course",
    shortTitle: "Sample Course",
    instructors: ["Ada Lovelace"],
    meetings: [meeting({ days: ["M", "W"], startMinutes: 9 * 60, endMinutes: 9 * 60 + 50 })],
    division: "III",
    requirements: { ws: false, dpe: false, qfr: false },
    enrollment: "Open",
    consent: "None",
    classNumber: "1000",
    classroom: null,
    crsid: "000001",
    crossListed: [],
    url: "https://catalog.williams.edu/test/detail/?cn=100",
    cancelled: false,
    tba: false,
    componentRole: "standalone",
    requiresSecondary: false,
    ...partial,
  };
}

export function range(
  id: string,
  days: AvailabilityRange["days"],
  startMinutes: number,
  endMinutes: number,
): AvailabilityRange {
  return { id, days, startMinutes, endMinutes };
}
