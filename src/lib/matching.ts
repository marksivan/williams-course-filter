import type {
  AvailabilityRange,
  CourseFilters,
  CourseOffering,
  CourseSection,
  MatchResult,
  MatchStatus,
} from "../types/course";
import {
  meetingsHaveUnknownTime,
  mergeAvailability,
  meetingFitsAvailability,
  requiredMeetings,
  sectionsOverlap,
} from "./availability";
import { activeAliases, chooseRepresentative, groupOfferings } from "./crosslist";
import { offeringMatchesFilters } from "./filters";

function offeringMeetings(offering: CourseOffering) {
  return chooseRepresentative(offering).meetings;
}

function sectionFits(
  offering: CourseOffering,
  ranges: AvailabilityRange[],
): MatchStatus | "none" {
  const course = chooseRepresentative(offering);
  if (course.cancelled && activeAliases(offering).length === 0) {
    return "none";
  }
  const meetings = offeringMeetings(offering);
  if (course.tba || meetingsHaveUnknownTime(meetings)) {
    return "potential";
  }
  if (ranges.length === 0) {
    return "available";
  }
  const availability = mergeAvailability(ranges);
  return requiredMeetings(meetings).every((meeting) => meetingFitsAvailability(meeting, availability))
    ? "confirmed"
    : "none";
}

function relatedSecondaries(
  primary: CourseOffering,
  offerings: CourseOffering[],
): CourseOffering[] {
  const primaryCourse = chooseRepresentative(primary);
  const primaryIds = new Set(primary.aliases.map((alias) => `${alias.subject}:${alias.number}`));
  return offerings.filter((candidate) => {
    const course = chooseRepresentative(candidate);
    if (course.componentRole !== "secondary") {
      return false;
    }
    if (primaryCourse.crsid && course.crsid === primaryCourse.crsid) {
      return true;
    }
    return candidate.aliases.some((alias) => primaryIds.has(`${alias.subject}:${alias.number}`));
  });
}

function combinationIsUsable(
  primary: CourseOffering,
  secondary: CourseOffering,
  ranges: AvailabilityRange[],
): boolean {
  const fit = sectionFits(secondary, ranges);
  if (fit === "none" || fit === "potential") {
    return false;
  }
  return !sectionsOverlap(offeringMeetings(primary), offeringMeetings(secondary));
}

export function findMatches(
  courses: CourseSection[],
  ranges: AvailabilityRange[],
  filters: CourseFilters,
): MatchResult[] {
  const offerings = groupOfferings(courses);
  const results: MatchResult[] = [];
  const showSecondary =
    filters.courseType === "LAB" || filters.courseType === "CON" || filters.courseType === "LSN";

  for (const offering of offerings) {
    if (!offeringMatchesFilters(offering, filters)) {
      continue;
    }

    const course = chooseRepresentative(offering, filters.subjects);
    if (course.componentRole === "secondary" && !showSecondary) {
      continue;
    }

    const fit = sectionFits(offering, ranges);
    if (fit === "none") {
      continue;
    }

    if (course.requiresSecondary && course.componentRole === "primary") {
      const secondaries = relatedSecondaries(offering, offerings);
      if (secondaries.length === 0) {
        results.push({
          offering,
          course,
          status: "potential",
          compatibleSecondaries: [],
          reasons: ["Required lab or conference sections could not be verified."],
        });
        continue;
      }

      const usable = secondaries.filter((section) => combinationIsUsable(offering, section, ranges));
      const unknown = secondaries.filter((section) => sectionFits(section, ranges) === "potential");

      if ((fit === "confirmed" || fit === "available") && usable.length > 0) {
        results.push({
          offering,
          course,
          status: fit,
          compatibleSecondaries: usable,
          reasons: [],
        });
        continue;
      }

      if (unknown.length > 0 || fit === "potential") {
        results.push({
          offering,
          course,
          status: "potential",
          compatibleSecondaries: [...usable, ...unknown],
          reasons: ["A required lab or conference time is TBA or could not be confirmed."],
        });
      }
      continue;
    }

    results.push({
      offering,
      course,
      status: fit,
      compatibleSecondaries: [],
      reasons:
        fit === "potential"
          ? [
              course.sectionType === "TUT"
                ? "Tutorial meeting time is TBA or arranged individually."
                : "Meeting time is TBA, so this course is a potential match.",
            ]
          : [],
    });
  }

  return results.sort((left, right) => {
    const rank = { confirmed: 0, available: 1, potential: 2 };
    if (left.status !== right.status) {
      return rank[left.status] - rank[right.status];
    }
    return `${left.course.subject} ${left.course.number} ${left.course.section}`.localeCompare(
      `${right.course.subject} ${right.course.number} ${right.course.section}`,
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
