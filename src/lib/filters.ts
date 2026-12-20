import type { CourseFilters, CourseSection } from "../types/course";

export function courseMatchesFilters(course: CourseSection, filters: CourseFilters): boolean {
  if (filters.subject && course.subject !== filters.subject) {
    const crossListed = course.crossListed.some((item) => item.subject === filters.subject);
    if (!crossListed) {
      return false;
    }
  }
  if (filters.division) {
    const ownDivision = course.division === filters.division;
    const crossDivision = course.crossListed.some((item) => item.division === filters.division);
    if (!ownDivision && !crossDivision) {
      return false;
    }
  }
  if (filters.ws && !course.requirements.ws) {
    return false;
  }
  if (filters.dpe && !course.requirements.dpe) {
    return false;
  }
  if (filters.qfr && !course.requirements.qfr) {
    return false;
  }
  if (filters.courseType && course.sectionType !== filters.courseType) {
    return false;
  }
  if (filters.enrollment && course.enrollment !== filters.enrollment) {
    return false;
  }
  if (filters.consent && course.consent !== filters.consent) {
    return false;
  }
  if (filters.keyword) {
    const haystack = [
      course.subject,
      course.number,
      course.section,
      course.title,
      course.shortTitle,
      course.instructors.join(" "),
      course.crossListed.map((item) => `${item.subject} ${item.number}`).join(" "),
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(filters.keyword.trim().toLowerCase())) {
      return false;
    }
  }
  return true;
}

export function activeFilterCount(filters: CourseFilters): number {
  return [
    filters.subject,
    filters.division,
    filters.ws,
    filters.dpe,
    filters.qfr,
    filters.courseType,
    filters.enrollment,
    filters.consent,
    filters.keyword.trim(),
  ].filter(Boolean).length;
}
