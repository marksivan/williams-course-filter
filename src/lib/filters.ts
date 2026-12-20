import type { CourseFilters, CourseOffering, CourseSection, Division } from "../types/course";
import { activeAliases } from "./crosslist";

function offeringSubjects(aliases: CourseSection[]): Set<string> {
  const subjects = new Set<string>();
  for (const alias of aliases) {
    subjects.add(alias.subject);
    for (const listing of alias.crossListed) {
      subjects.add(listing.subject);
    }
  }
  return subjects;
}

function offeringDivisions(aliases: CourseSection[]): Set<string> {
  const divisions = new Set<string>();
  for (const alias of aliases) {
    if (alias.division) {
      divisions.add(alias.division);
    }
    for (const listing of alias.crossListed) {
      if (listing.division) {
        divisions.add(listing.division);
      }
    }
  }
  return divisions;
}

export function offeringMatchesFilters(offering: CourseOffering, filters: CourseFilters): boolean {
  const aliases = activeAliases(offering);
  if (aliases.length === 0) {
    return false;
  }

  if (filters.subjects.length > 0) {
    const subjects = offeringSubjects(aliases);
    if (!filters.subjects.some((subject) => subjects.has(subject))) {
      return false;
    }
  }

  if (filters.divisions.length > 0) {
    const divisions = offeringDivisions(aliases);
    if (!filters.divisions.some((division) => divisions.has(division))) {
      return false;
    }
  }

  const requirements = aliases.reduce(
    (current, alias) => ({
      ws: current.ws || alias.requirements.ws,
      dpe: current.dpe || alias.requirements.dpe,
      qfr: current.qfr || alias.requirements.qfr,
    }),
    { ws: false, dpe: false, qfr: false },
  );
  if (filters.ws && !requirements.ws) {
    return false;
  }
  if (filters.dpe && !requirements.dpe) {
    return false;
  }
  if (filters.qfr && !requirements.qfr) {
    return false;
  }

  if (filters.courseType && !aliases.some((alias) => alias.sectionType === filters.courseType)) {
    return false;
  }
  if (filters.enrollment && !aliases.some((alias) => alias.enrollment === filters.enrollment)) {
    return false;
  }
  if (filters.consent && !aliases.some((alias) => alias.consent === filters.consent)) {
    return false;
  }
  if (filters.keyword) {
    const haystack = aliases
      .flatMap((alias) => [
        alias.subject,
        alias.number,
        alias.section,
        alias.title,
        alias.shortTitle,
        alias.instructors.join(" "),
        alias.crossListed.map((item) => `${item.subject} ${item.number}`).join(" "),
      ])
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(filters.keyword.trim().toLowerCase())) {
      return false;
    }
  }
  return true;
}

export function courseMatchesFilters(course: CourseSection, filters: CourseFilters): boolean {
  return offeringMatchesFilters(
    { id: course.id, representative: course, aliases: [course] },
    filters,
  );
}

export function activeFilterCount(filters: CourseFilters): number {
  return [
    filters.subjects.length > 0,
    filters.divisions.length > 0,
    filters.ws,
    filters.dpe,
    filters.qfr,
    filters.courseType,
    filters.enrollment,
    filters.consent,
    filters.keyword.trim(),
  ].filter(Boolean).length;
}

export function toggleValue<T extends string>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export function divisionLabel(division: Division): string {
  return `Division ${division}`;
}
