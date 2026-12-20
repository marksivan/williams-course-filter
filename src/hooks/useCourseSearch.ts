import { useMemo, useState } from "react";
import { findMatches } from "../lib/matching";
import type { AvailabilityRange, CourseFilters, CourseSection } from "../types/course";
import { EMPTY_FILTERS } from "../types/course";

export function useCourseSearch(courses: CourseSection[]) {
  const [ranges, setRanges] = useState<AvailabilityRange[]>([]);
  const [filters, setFilters] = useState<CourseFilters>(EMPTY_FILTERS);

  const results = useMemo(
    () => findMatches(courses, ranges, filters),
    [courses, ranges, filters],
  );

  return {
    ranges,
    setRanges,
    filters,
    setFilters,
    results,
  };
}
