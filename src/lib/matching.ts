import type {
  AvailabilityRange,
  CourseFilters,
  CourseSection,
  MatchResult,
} from "../types/course";
import { mergeAvailability, meetingFitsAvailability, requiredMeetings } from "./availability";
import { courseMatchesFilters } from "./filters";

function sectionFits(
  course: CourseSection,
  ranges: AvailabilityRange[],
): "confirmed" | "potential" | "none" {
  if (course.cancelled) {
    return "none";
  }
  const meetings = requiredMeetings(course.meetings);
  if (meetings.length === 0 || meetings.some((meeting) => meeting.tba)) {
    return "potential";
  }
  if (ranges.length === 0) {
    return "confirmed";
  }
  const availability = mergeAvailability(ranges);
  return meetings.every((meeting) => meetingFitsAvailability(meeting, availability))
    ? "confirmed"
    : "none";
}

function relatedSecondaries(course: CourseSection, allCourses: CourseSection[]): CourseSection[] {
  return allCourses.filter(
    (candidate) =>
      candidate.strm === course.strm &&
      candidate.subject === course.subject &&
      candidate.number === course.number &&
      candidate.componentRole === "secondary" &&
      !candidate.cancelled,
  );
}

export function findMatches(
  courses: CourseSection[],
  ranges: AvailabilityRange[],
  filters: CourseFilters,
): MatchResult[] {
  const results: MatchResult[] = [];

  for (const course of courses) {
    if (course.cancelled && filters.enrollment !== "Cancelled") {
      continue;
    }
    if (!courseMatchesFilters(course, filters)) {
      continue;
    }

    const showSecondary = filters.courseType === "LAB" || filters.courseType === "CON" || filters.courseType === "LSN";
    if (course.componentRole === "secondary" && !showSecondary) {
      continue;
    }

    const fit = sectionFits(course, ranges);
    if (fit === "none") {
      continue;
    }

    if (course.requiresSecondary && course.componentRole === "primary") {
      const secondaries = relatedSecondaries(course, courses);
      if (secondaries.length === 0) {
        results.push({
          course,
          status: "potential",
          compatibleSecondaries: [],
          reasons: ["Required lab or conference sections could not be verified."],
        });
        continue;
      }

      const confirmedSecondaries = secondaries.filter(
        (section) => sectionFits(section, ranges) === "confirmed",
      );
      const potentialSecondaries = secondaries.filter(
        (section) => sectionFits(section, ranges) === "potential",
      );

      if (fit === "confirmed" && confirmedSecondaries.length > 0) {
        results.push({
          course,
          status: "confirmed",
          compatibleSecondaries: confirmedSecondaries,
          reasons: [],
        });
        continue;
      }

      if (potentialSecondaries.length > 0 || fit === "potential") {
        results.push({
          course,
          status: "potential",
          compatibleSecondaries: [...confirmedSecondaries, ...potentialSecondaries],
          reasons: ["A required lab or conference time is TBA or could not be confirmed."],
        });
      }
      continue;
    }

    results.push({
      course,
      status: fit,
      compatibleSecondaries: [],
      reasons:
        fit === "potential"
          ? ["Meeting time is TBA, so this course is a potential match."]
          : [],
    });
  }

  return results.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === "confirmed" ? -1 : 1;
    }
    return `${a.course.subject} ${a.course.number} ${a.course.section}`.localeCompare(
      `${b.course.subject} ${b.course.number} ${b.course.section}`,
    );
  });
}

export function defaultTermId(terms: { id: string; semester: string }[], now = new Date()): string {
  if (terms.length === 0) {
    return "";
  }
  const month = now.getMonth();
  const preferred =
    month === 0 ? "winter" : month >= 1 && month <= 4 ? "spring" : month === 11 ? "winter" : "fall";
  return terms.find((term) => term.semester === preferred)?.id ?? terms[0].id;
}
