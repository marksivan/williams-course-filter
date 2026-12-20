import { useEffect, useMemo, useState } from "react";
import {
  findSavedConflicts,
  readSavedCourses,
  savedOfferingsForTerm,
  toggleSavedCourse,
  writeSavedCourses,
  type SavedCoursesByTerm,
} from "../lib/saved";
import type { CourseSection } from "../types/course";

export function useSavedCourses(termId: string, courses: CourseSection[]) {
  const [saved, setSaved] = useState<SavedCoursesByTerm>({});

  useEffect(() => {
    setSaved(readSavedCourses());
  }, []);

  const savedIds = saved[termId] ?? [];
  const offerings = useMemo(() => savedOfferingsForTerm(courses, savedIds), [courses, savedIds]);
  const conflicts = useMemo(() => findSavedConflicts(offerings), [offerings]);

  function toggle(offeringKey: string) {
    setSaved((current) => {
      const next = toggleSavedCourse(current, termId, offeringKey);
      writeSavedCourses(next);
      return next;
    });
  }

  return {
    savedIds,
    offerings,
    conflicts,
    toggle,
    isSaved: (offeringKey: string) => savedIds.includes(offeringKey),
  };
}
