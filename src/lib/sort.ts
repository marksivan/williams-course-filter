import { requiredMeetings } from "./availability";
import type { MatchResult } from "../types/course";

export const SORT_OPTIONS = [
  { value: "code", label: "Course code" },
  { value: "title", label: "Course title" },
  { value: "time", label: "Earliest meeting time" },
  { value: "enrollment", label: "Enrollment status" },
] as const;

export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

export const DEFAULT_SORT: SortKey = "code";

function courseCodeKey(result: MatchResult): string {
  const course = result.course;
  return `${course.subject} ${course.number} ${course.section}`;
}

function earliestMeeting(result: MatchResult): number {
  const starts = requiredMeetings(result.course.meetings)
    .map((meeting) => meeting.startMinutes)
    .filter((value): value is number => value !== null);
  return starts.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...starts);
}

function enrollmentRank(status: string): number {
  if (status === "Open") return 0;
  if (status === "Closed") return 2;
  if (status === "Cancelled") return 3;
  return 1;
}

export function sortResults(results: MatchResult[], sortKey: SortKey): MatchResult[] {
  return [...results].sort((left, right) => {
    let comparison = 0;
    if (sortKey === "title") {
      comparison = left.course.title.localeCompare(right.course.title);
    } else if (sortKey === "time") {
      comparison = earliestMeeting(left) - earliestMeeting(right);
    } else if (sortKey === "enrollment") {
      comparison = enrollmentRank(left.course.enrollment) - enrollmentRank(right.course.enrollment);
    } else {
      comparison = courseCodeKey(left).localeCompare(courseCodeKey(right), undefined, { numeric: true });
    }
    return comparison || courseCodeKey(left).localeCompare(courseCodeKey(right), undefined, { numeric: true });
  });
}
