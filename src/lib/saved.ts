import type { CourseOffering, CourseSection } from "../types/course";
import { requiredMeetings, sectionsOverlap } from "./availability";
import { chooseRepresentative, groupOfferings, offeringId } from "./crosslist";

const STORAGE_KEY = "williams-course-finder:saved:v1";

export type SavedCoursesByTerm = Record<string, string[]>;

export function readSavedCourses(): SavedCoursesByTerm {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as SavedCoursesByTerm;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function writeSavedCourses(saved: SavedCoursesByTerm): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
}

export function toggleSavedCourse(
  saved: SavedCoursesByTerm,
  termId: string,
  offeringKey: string,
): SavedCoursesByTerm {
  const current = saved[termId] ?? [];
  const next = current.includes(offeringKey)
    ? current.filter((id) => id !== offeringKey)
    : [...current, offeringKey];
  return { ...saved, [termId]: next };
}

export function savedOfferingsForTerm(
  courses: CourseSection[],
  savedIds: string[],
): CourseOffering[] {
  const offerings = groupOfferings(courses);
  const wanted = new Set(savedIds);
  return offerings.filter(
    (offering) => wanted.has(offering.id) || offering.aliases.some((alias) => wanted.has(alias.id)),
  );
}

export interface ScheduleConflict {
  leftId: string;
  rightId: string;
  leftLabel: string;
  rightLabel: string;
  uncertain: boolean;
}

function offeringLabel(offering: CourseOffering): string {
  const course = chooseRepresentative(offering);
  return `${course.subject} ${course.number}-${course.section}`;
}

function offeringUncertain(offering: CourseOffering): boolean {
  const meetings = requiredMeetings(chooseRepresentative(offering).meetings);
  return (
    meetings.length === 0 ||
    meetings.some((meeting) => meeting.tba || meeting.startMinutes === null || meeting.days.length === 0)
  );
}

export function findSavedConflicts(offerings: CourseOffering[]): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  for (let i = 0; i < offerings.length; i += 1) {
    for (let j = i + 1; j < offerings.length; j += 1) {
      const left = offerings[i];
      const right = offerings[j];
      const uncertain = offeringUncertain(left) || offeringUncertain(right);
      const overlap = sectionsOverlap(
        chooseRepresentative(left).meetings,
        chooseRepresentative(right).meetings,
      );
      if (overlap || uncertain) {
        conflicts.push({
          leftId: left.id,
          rightId: right.id,
          leftLabel: offeringLabel(left),
          rightLabel: offeringLabel(right),
          uncertain: uncertain && !overlap,
        });
      }
    }
  }
  return conflicts;
}

export function savedKeyForCourse(course: CourseSection): string {
  return offeringId(course);
}
