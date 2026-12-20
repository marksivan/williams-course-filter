import type { CourseOffering, CourseSection } from "../types/course";

export function offeringId(course: CourseSection): string {
  return course.crsid ? `${course.strm}:${course.crsid}:${course.section}` : course.id;
}

function aliasSort(left: CourseSection, right: CourseSection): number {
  return `${left.subject} ${left.number}`.localeCompare(`${right.subject} ${right.number}`);
}

export function groupOfferings(courses: CourseSection[]): CourseOffering[] {
  const groups = new Map<string, CourseSection[]>();
  for (const course of courses) {
    const id = offeringId(course);
    const current = groups.get(id) ?? [];
    current.push(course);
    groups.set(id, current);
  }

  const offerings: CourseOffering[] = [];
  for (const [id, aliases] of groups) {
    const sorted = [...aliases].sort(aliasSort);
    const active = sorted.filter((alias) => !alias.cancelled);
    if (active.length === 0) {
      continue;
    }
    offerings.push({
      id,
      representative: active[0],
      aliases: sorted,
    });
  }
  return offerings;
}

export function activeAliases(offering: CourseOffering): CourseSection[] {
  return offering.aliases.filter((alias) => !alias.cancelled);
}

export function chooseRepresentative(
  offering: CourseOffering,
  preferredSubjects: string[] = [],
): CourseSection {
  const active = activeAliases(offering);
  const preferred = active.find((alias) => preferredSubjects.includes(alias.subject));
  return preferred ?? active[0] ?? offering.representative;
}

export function offeringCodes(offering: CourseOffering): string {
  return activeAliases(offering)
    .map((alias) => `${alias.subject} ${alias.number}`)
    .join(" / ");
}
